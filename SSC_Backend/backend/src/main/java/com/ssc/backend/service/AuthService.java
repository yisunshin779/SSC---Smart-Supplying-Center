package com.ssc.backend.service;

import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.AuthRequestDTO;
import com.ssc.backend.dto.AuthResponseDTO;
import com.ssc.backend.dto.EmailOnlyRequest;
import com.ssc.backend.dto.RegisterResponseDTO;
import com.ssc.backend.dto.ResetPasswordRequest;
import com.ssc.backend.dto.VerifyOtpRequest;
import com.ssc.backend.dto.VerifyResetOtpResponseDTO;
import com.ssc.backend.entity.Account;
import com.ssc.backend.exception.EmailNotVerifiedException;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.security.JwtUtil;

@Service
public class AuthService {

    private static final Set<String> ALLOWED_REGISTER_ROLES = Set.of(
            "ROLE_CUSTOMER",
            "ROLE_SUPPLIER"
    );
    private static final Pattern USERNAME_PATTERN =
            Pattern.compile("^[a-zA-Z0-9._-]{3,50}$");
    private static final String BLACKLIST_PREFIX = "blacklist:";

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final StringRedisTemplate redisTemplate;
    private final OtpService otpService;

    public AuthService(AccountRepository accountRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       StringRedisTemplate redisTemplate,
                       OtpService otpService) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.redisTemplate = redisTemplate;
        this.otpService = otpService;
    }

    @Transactional
    public RegisterResponseDTO register(AuthRequestDTO request) {
        String normalizedUsername = trimToNull(request.getUsername());
        if (normalizedUsername == null || !USERNAME_PATTERN.matcher(normalizedUsername).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên đăng nhập chỉ gồm chữ, số, dấu . _ - và dài từ 3 đến 50 ký tự."
            );
        }

        String password = request.getPassword();
        if (password == null || password.isBlank() || password.length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mật khẩu phải có tối thiểu 6 ký tự và không được toàn khoảng trắng."
            );
        }

        if (accountRepository.existsByUsername(normalizedUsername)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Tên đăng nhập đã tồn tại!");
        }

        String email = otpService.requireValidEmail(request.getEmail());
        if (accountRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được sử dụng!");
        }

        String fullName = trimToNull(request.getFullName());
        if (fullName != null && fullName.length() > 120) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên hiển thị không được vượt quá 120 ký tự."
            );
        }

        String rawRole = trimToNull(request.getRole());
        String role = (rawRole == null)
                ? "ROLE_CUSTOMER"
                : rawRole.toUpperCase(Locale.ROOT);

        if ("ROLE_ADMIN".equals(role)) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Không được phép đăng ký tài khoản hệ thống (ROLE_ADMIN)."
            );
        }
        if (!ALLOWED_REGISTER_ROLES.contains(role)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vai trò không hợp lệ! Chỉ cho phép đăng ký ROLE_CUSTOMER hoặc ROLE_SUPPLIER."
            );
        }

        Account newAccount = new Account(
                normalizedUsername,
                passwordEncoder.encode(password),
                role,
                email,
                fullName
        );
        newAccount.setEmailVerified(false);
        accountRepository.save(newAccount);

        // Đặt cooldown và gửi OTP; nếu gửi lỗi (503) transaction sẽ tự rollback để không tạo user treo
        otpService.acquireCooldown(OtpPurpose.REGISTER_VERIFY, email);
        otpService.issueAndSendOtp(OtpPurpose.REGISTER_VERIFY, email, normalizedUsername);

        return new RegisterResponseDTO(
                "Đã gửi mã OTP 6 chữ số tới email. Vui lòng xác thực để hoàn tất đăng ký.",
                normalizedUsername,
                email,
                true
        );
    }

    @Transactional
    public String verifyEmail(VerifyOtpRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu xác thực đang trống.");
        }
        String email = otpService.requireValidEmail(request.email());
        otpService.verifyAndConsumeOtp(OtpPurpose.REGISTER_VERIFY, email, request.otp());

        Account account = accountRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản tương ứng với email này."
                ));

        if (!account.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
            );
        }

        if (!account.isEmailVerified()) {
            account.setEmailVerified(true);
            accountRepository.save(account);
        }

        return "Xác thực email thành công! Bạn có thể đăng nhập vào hệ thống.";
    }

    public String resendVerificationOtp(EmailOnlyRequest request) {
        String email = otpService.requireValidEmail(request != null ? request.email() : null);

        // Áp dụng cooldown cho cả email không tồn tại để chống spam và dò tài khoản
        otpService.acquireCooldown(OtpPurpose.REGISTER_VERIFY, email);

        accountRepository.findByEmailIgnoreCase(email)
                .filter(acc -> acc.isEnabled() && !acc.isEmailVerified())
                .ifPresent(acc -> otpService.issueAndSendOtp(
                        OtpPurpose.REGISTER_VERIFY,
                        email,
                        acc.getUsername()
                ));

        return "Nếu email đang chờ xác thực trong hệ thống, mã OTP mới đã được gửi.";
    }

    public String forgotPassword(EmailOnlyRequest request) {
        String email = otpService.requireValidEmail(request != null ? request.email() : null);

        otpService.acquireCooldown(OtpPurpose.PASSWORD_RESET, email);

        accountRepository.findByEmailIgnoreCase(email)
                .filter(Account::isEnabled)
                .ifPresent(acc -> otpService.issueAndSendOtp(
                        OtpPurpose.PASSWORD_RESET,
                        email,
                        acc.getUsername()
                ));

        return "Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi.";
    }

    public VerifyResetOtpResponseDTO verifyResetOtp(VerifyOtpRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu xác thực đang trống.");
        }
        String email = otpService.requireValidEmail(request.email());
        otpService.verifyAndConsumeOtp(OtpPurpose.PASSWORD_RESET, email, request.otp());

        String resetToken = otpService.issueResetToken(email);
        return new VerifyResetOtpResponseDTO(
                "Xác thực OTP thành công. Vui lòng nhập mật khẩu mới.",
                resetToken
        );
    }

    @Transactional
    public String resetPassword(ResetPasswordRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu đặt lại mật khẩu đang trống.");
        }

        String email = otpService.requireValidEmail(request.email());
        String newPassword = request.newPassword();

        // Kiểm tra mật khẩu trước để không làm mất resetToken nếu người dùng gõ thiếu ký tự
        if (newPassword == null || newPassword.isBlank() || newPassword.length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mật khẩu mới phải có tối thiểu 6 ký tự và không được toàn khoảng trắng."
            );
        }

        otpService.consumeResetToken(email, request.resetToken());

        Account account = accountRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản tương ứng với email này."
                ));

        if (!account.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
            );
        }

        account.setPassword(passwordEncoder.encode(newPassword));
        if (!account.isEmailVerified()) {
            account.setEmailVerified(true);
        }
        accountRepository.save(account);

        return "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.";
    }

    public AuthResponseDTO login(AuthRequestDTO request) {
        String normalizedUsername = trimToNull(request.getUsername());
        String password = request.getPassword();
        if (normalizedUsername == null || password == null || password.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên đăng nhập và mật khẩu không được để trống!"
            );
        }

        Account account = accountRepository.findByUsername(normalizedUsername)
                .orElseThrow(() -> new IllegalArgumentException("Sai tên đăng nhập hoặc mật khẩu!"));

        if (!passwordEncoder.matches(password, account.getPassword())) {
            throw new IllegalArgumentException("Sai tên đăng nhập hoặc mật khẩu!");
        }

        // Chỉ kiểm tra trạng thái sau khi mật khẩu khớp để tránh lộ thông tin tài khoản
        if (!account.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
            );
        }

        if (!account.isEmailVerified()) {
            throw new EmailNotVerifiedException(
                    "Tài khoản chưa xác thực email. Vui lòng nhập mã OTP 6 chữ số để kích hoạt.",
                    account.getEmail()
            );
        }

        String token = jwtUtil.generateToken(account.getUsername(), account.getRole());
        return new AuthResponseDTO(token, account.getUsername(), account.getRole());
    }

    public String logout(String authHeader) {
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);
            if (jwtUtil.validateToken(token)) {
                long remainingMillis = jwtUtil.getRemainingExpirationMillis(token);
                if (remainingMillis > 0) {
                    redisTemplate.opsForValue().set(
                            BLACKLIST_PREFIX + token,
                            "revoked",
                            Duration.ofMillis(remainingMillis)
                    );
                }
            }
        }
        return "Đăng xuất thành công!";
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}