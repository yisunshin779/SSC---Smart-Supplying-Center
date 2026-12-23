package com.ssc.backend.service;

import java.time.Duration;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.AuthRequestDTO;
import com.ssc.backend.dto.AuthResponseDTO;
import com.ssc.backend.entity.Account;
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
    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final String BLACKLIST_PREFIX = "blacklist:";

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;
    private final StringRedisTemplate redisTemplate;

    public AuthService(AccountRepository accountRepository,
                       PasswordEncoder passwordEncoder,
                       JwtUtil jwtUtil,
                       StringRedisTemplate redisTemplate) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtUtil = jwtUtil;
        this.redisTemplate = redisTemplate;
    }

    public String register(AuthRequestDTO request) {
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
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Tên đăng nhập đã tồn tại!"
            );
        }

        String email = normalizeEmail(request.getEmail());
        if (email == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Vui lòng nhập địa chỉ email!"
            );
        }
        if (email.length() > 255 || !EMAIL_PATTERN.matcher(email).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Địa chỉ email không hợp lệ!"
            );
        }
        if (accountRepository.existsByEmailIgnoreCase(email)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Email này đã được sử dụng!"
            );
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
        accountRepository.save(newAccount);
        return "Đăng ký tài khoản thành công!";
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

        // Kiểm tra sau khi mật khẩu đã khớp để tránh lộ trạng thái khóa tài khoản
        if (!account.isEnabled()) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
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

    private String normalizeEmail(String raw) {
        String trimmed = trimToNull(raw);
        return trimmed != null ? trimmed.toLowerCase(Locale.ROOT) : null;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}