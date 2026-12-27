package com.ssc.backend.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class OtpService {

    private static final Duration OTP_TTL = Duration.ofMinutes(5);
    private static final Duration COOLDOWN_TTL = Duration.ofSeconds(60);
    private static final Duration RESET_TOKEN_TTL = Duration.ofMinutes(10);
    private static final int MAX_ATTEMPTS = 5;

    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private static final String OTP_PREFIX = "otp:code:";
    private static final String COOLDOWN_PREFIX = "otp:cooldown:";
    private static final String ATTEMPTS_PREFIX = "otp:attempts:";
    private static final String RESET_TOKEN_PREFIX = "otp:reset-token:";

    private final StringRedisTemplate redisTemplate;
    private final EmailService emailService;

    private static final Logger log = LoggerFactory.getLogger(OtpService.class);

    public OtpService(StringRedisTemplate redisTemplate, EmailService emailService) {
        this.redisTemplate = redisTemplate;
        this.emailService = emailService;
    }

    public String normalizeEmail(String rawEmail) {
        if (rawEmail == null) return null;
        String trimmed = rawEmail.trim().toLowerCase(Locale.ROOT);
        return trimmed.isEmpty() ? null : trimmed;
    }

    public String requireValidEmail(String rawEmail) {
        String email = normalizeEmail(rawEmail);
        if (email == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập địa chỉ email.");
        }
        if (email.length() > 255 || !EMAIL_PATTERN.matcher(email).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Địa chỉ email không hợp lệ.");
        }
        return email;
    }

    public void acquireCooldown(OtpPurpose purpose, String normalizedEmail) {
        String cooldownKey = buildKey(COOLDOWN_PREFIX, purpose, normalizedEmail);
        Boolean acquired = redisTemplate.opsForValue()
                .setIfAbsent(cooldownKey, "1", COOLDOWN_TTL);
        if (!Boolean.TRUE.equals(acquired)) {
            throw new ResponseStatusException(
                    HttpStatus.TOO_MANY_REQUESTS,
                    "Bạn thao tác quá nhanh. Vui lòng chờ 60 giây trước khi yêu cầu mã mới."
            );
        }
    }

    public void issueAndSendOtp(OtpPurpose purpose, String normalizedEmail, String username) {
        String otp = String.format("%06d", SECURE_RANDOM.nextInt(1_000_000));
        String otpKey = buildKey(OTP_PREFIX, purpose, normalizedEmail);
        String attemptsKey = buildKey(ATTEMPTS_PREFIX, purpose, normalizedEmail);
        String cooldownKey = buildKey(COOLDOWN_PREFIX, purpose, normalizedEmail);

        String hash = sha256Hex(purpose.name() + ":" + normalizedEmail + ":" + otp);
        redisTemplate.opsForValue().set(otpKey, hash, OTP_TTL);
        redisTemplate.delete(attemptsKey);

        try {
            emailService.sendOtpEmail(
                    normalizedEmail,
                    username,
                    otp,
                    (int) OTP_TTL.toMinutes(),
                    purpose
            );
        } catch (MailException ex) {
            log.error("Gui email OTP that bai toi {} (purpose={}): {}", normalizedEmail, purpose, ex.getMessage(), ex);
    // Dọn sạch key nếu gửi mail lỗi để người dùng không bị khóa 60s oan
    redisTemplate.delete(otpKey);
    redisTemplate.delete(attemptsKey);
    redisTemplate.delete(cooldownKey);
    throw new ResponseStatusException(
            HttpStatus.SERVICE_UNAVAILABLE,
            "Hệ thống gửi email tạm thời gián đoạn. Vui lòng thử lại sau."
    );
        }
    }

    public void verifyAndConsumeOtp(OtpPurpose purpose, String normalizedEmail, String rawOtp) {
        String otp = rawOtp != null ? rawOtp.trim() : "";
        if (!otp.matches("\\d{6}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã OTP phải gồm đúng 6 chữ số.");
        }

        String otpKey = buildKey(OTP_PREFIX, purpose, normalizedEmail);
        String attemptsKey = buildKey(ATTEMPTS_PREFIX, purpose, normalizedEmail);

        String storedHash = redisTemplate.opsForValue().get(otpKey);
        if (storedHash == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu mã mới."
            );
        }

        String inputHash = sha256Hex(purpose.name() + ":" + normalizedEmail + ":" + otp);
        boolean matched = MessageDigest.isEqual(
                storedHash.getBytes(StandardCharsets.UTF_8),
                inputHash.getBytes(StandardCharsets.UTF_8)
        );

        if (!matched) {
            Long attempts = redisTemplate.opsForValue().increment(attemptsKey);
            if (attempts != null && attempts == 1L) {
                redisTemplate.expire(attemptsKey, OTP_TTL);
            }
            if (attempts != null && attempts >= MAX_ATTEMPTS) {
                redisTemplate.delete(otpKey);
                redisTemplate.delete(attemptsKey);
                throw new ResponseStatusException(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Bạn đã nhập sai mã OTP quá " + MAX_ATTEMPTS + " lần. Vui lòng yêu cầu mã mới."
                );
            }
            long remaining = MAX_ATTEMPTS - (attempts != null ? attempts : 1L);
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã OTP không chính xác. Bạn còn " + remaining + " lần thử."
            );
        }

        // Xóa ngay khi đúng để OTP chỉ sử dụng được một lần
        redisTemplate.delete(otpKey);
        redisTemplate.delete(attemptsKey);
    }

    public String issueResetToken(String normalizedEmail) {
        String token = UUID.randomUUID().toString();
        String key = RESET_TOKEN_PREFIX + normalizedEmail;
        String hash = sha256Hex("RESET_TOKEN:" + normalizedEmail + ":" + token);
        redisTemplate.opsForValue().set(key, hash, RESET_TOKEN_TTL);
        return token;
    }

    public void consumeResetToken(String normalizedEmail, String rawResetToken) {
        if (rawResetToken == null || rawResetToken.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Phiên đặt lại mật khẩu không hợp lệ. Vui lòng xác thực OTP lại."
            );
        }

        String key = RESET_TOKEN_PREFIX + normalizedEmail;
        String storedHash = redisTemplate.opsForValue().get(key);
        if (storedHash == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Phiên đặt lại mật khẩu đã hết hạn (quá 10 phút). Vui lòng thực hiện lại."
            );
        }

        String inputHash = sha256Hex("RESET_TOKEN:" + normalizedEmail + ":" + rawResetToken.trim());
        boolean matched = MessageDigest.isEqual(
                storedHash.getBytes(StandardCharsets.UTF_8),
                inputHash.getBytes(StandardCharsets.UTF_8)
        );

        if (!matched) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mã phiên đặt lại mật khẩu không hợp lệ."
            );
        }

        redisTemplate.delete(key);
    }

    private String buildKey(String prefix, OtpPurpose purpose, String normalizedEmail) {
        return prefix + purpose.name() + ":" + normalizedEmail;
    }

    private String sha256Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("Thiếu thuật toán SHA-256.", ex);
        }
    }
}