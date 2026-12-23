package com.ssc.backend.service;

import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.AccountProfileDTO;
import com.ssc.backend.dto.AdminCreateAccountRequest;
import com.ssc.backend.dto.ChangePasswordRequest;
import com.ssc.backend.dto.UpdateProfileRequest;
import com.ssc.backend.entity.Account;
import com.ssc.backend.repository.AccountRepository;

@Service
public class AccountService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final Pattern USERNAME_PATTERN =
            Pattern.compile("^[a-zA-Z0-9._-]{3,50}$");
    private static final Set<String> VALID_ROLES =
            Set.of("ROLE_CUSTOMER", "ROLE_SUPPLIER", "ROLE_ADMIN");
    private static final Set<String> CREATABLE_ROLES =
        Set.of("ROLE_CUSTOMER", "ROLE_SUPPLIER");

    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;

    public AccountService(
            AccountRepository accountRepository,
            PasswordEncoder passwordEncoder) {
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional(readOnly = true)
    public AccountProfileDTO getMyProfile(String username) {
        return AccountProfileDTO.from(findByUsernameOrThrow(username));
    }

    @Transactional
    public AccountProfileDTO updateMyProfile(String username, UpdateProfileRequest req) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu cập nhật đang trống.");
        }

        Account account = findByUsernameOrThrow(username);

        String fullName = trimToNull(req.fullName());
        if (fullName != null && fullName.length() > 120) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên hiển thị không được vượt quá 120 ký tự."
            );
        }
        account.setFullName(fullName);

        // Nếu gửi email có giá trị thì validate và kiểm tra trùng; bỏ trống thì giữ email hiện tại
        // để tài khoản xưởng cũ chưa có email vẫn cập nhật được tên hiển thị
        String normalizedEmail = normalizeEmail(req.email());
        if (normalizedEmail != null) {
            validateEmail(normalizedEmail);
            if (accountRepository.existsByEmailIgnoreCaseAndIdNot(normalizedEmail, account.getId())) {
                throw new ResponseStatusException(
                        HttpStatus.CONFLICT,
                        "Email này đã được sử dụng bởi tài khoản khác."
                );
            }
            account.setEmail(normalizedEmail);
        }

        return AccountProfileDTO.from(accountRepository.save(account));
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest req) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu đổi mật khẩu đang trống.");
        }
        if (req.currentPassword() == null || req.currentPassword().isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng nhập mật khẩu hiện tại.");
        }
        if (req.newPassword() == null || req.newPassword().length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mật khẩu mới phải có tối thiểu 6 ký tự."
            );
        }

        Account account = findByUsernameOrThrow(username);
        if (!passwordEncoder.matches(req.currentPassword(), account.getPassword())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mật khẩu hiện tại không chính xác.");
        }
        if (passwordEncoder.matches(req.newPassword(), account.getPassword())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mật khẩu mới phải khác mật khẩu hiện tại."
            );
        }

        account.setPassword(passwordEncoder.encode(req.newPassword()));
        accountRepository.save(account);
    }

    @Transactional(readOnly = true)
    public List<AccountProfileDTO> searchAccounts(String keyword, String role, Boolean enabled) {
        String trimmedKeyword = trimToNull(keyword);
        String pattern = trimmedKeyword != null
                ? "%" + trimmedKeyword.toLowerCase(Locale.ROOT) + "%"
                : null;

        String normalizedRole = trimToNull(role);
        if (normalizedRole != null) {
            normalizedRole = normalizedRole.toUpperCase(Locale.ROOT);
            if (!VALID_ROLES.contains(normalizedRole)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vai trò lọc không hợp lệ.");
            }
        }

        return accountRepository.searchAccounts(pattern, normalizedRole, enabled).stream()
                .map(AccountProfileDTO::from)
                .toList();
    }

    @Transactional
    public AccountProfileDTO createAccountByAdmin(AdminCreateAccountRequest req) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu tạo tài khoản đang trống.");
        }

        String username = trimToNull(req.username());
        if (username == null || !USERNAME_PATTERN.matcher(username).matches()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Username chỉ gồm chữ, số, dấu . _ - và dài từ 3 đến 50 ký tự."
            );
        }
        if (req.password() == null || req.password().length() < 6) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Mật khẩu phải có tối thiểu 6 ký tự."
            );
        }

        String role = trimToNull(req.role());
        if (role != null) {
            role = role.toUpperCase(Locale.ROOT);
        }
        if ("ROLE_ADMIN".equals(role)) {
            throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Không được phép tạo thêm tài khoản hệ thống (ROLE_ADMIN)."
            );
        }
        if (role == null || !CREATABLE_ROLES.contains(role)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Vai trò tạo mới chỉ được là ROLE_CUSTOMER hoặc ROLE_SUPPLIER."
            );
        }

        String email = normalizeEmail(req.email());
        if (email != null) {
            validateEmail(email);
            if (accountRepository.existsByEmailIgnoreCase(email)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "Email này đã được sử dụng.");
            }
        }

        String fullName = trimToNull(req.fullName());
        if (fullName != null && fullName.length() > 120) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Tên hiển thị không được vượt quá 120 ký tự."
            );
        }

        if (accountRepository.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username này đã tồn tại.");
        }

        Account account = new Account(
                username,
                passwordEncoder.encode(req.password()),
                role,
                email,
                fullName
        );
        return AccountProfileDTO.from(accountRepository.save(account));
    }

    @Transactional
    public AccountProfileDTO updateAccountEnabled(
            String currentAdminUsername,
            Integer targetId,
            Boolean enabled) {
        if (enabled == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu trạng thái kích hoạt (enabled).");
        }

        Account target = accountRepository.findById(targetId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản #" + targetId + "."
                ));

        if (!enabled) {
    if ("ROLE_ADMIN".equals(target.getRole())) {
        throw new ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Không thể khóa tài khoản hệ thống."
        );
    }
    if (currentAdminUsername != null && currentAdminUsername.equals(target.getUsername())) {
        throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Bạn không thể tự khóa tài khoản đang đăng nhập."
        );
    }
}

        target.setEnabled(enabled);
        return AccountProfileDTO.from(accountRepository.save(target));
    }

    public String normalizeEmail(String raw) {
        String trimmed = trimToNull(raw);
        return trimmed != null ? trimmed.toLowerCase(Locale.ROOT) : null;
    }

    public void validateEmail(String normalizedEmail) {
        if (normalizedEmail.length() > 255 || !EMAIL_PATTERN.matcher(normalizedEmail).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Địa chỉ email không hợp lệ.");
        }
    }

    private Account findByUsernameOrThrow(String username) {
        return accountRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy tài khoản hiện tại."
                ));
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}