package com.ssc.backend.controller;

import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.DisabledException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.AuthRequestDTO;
import com.ssc.backend.dto.EmailOnlyRequest;
import com.ssc.backend.dto.ResetPasswordRequest;
import com.ssc.backend.dto.VerifyOtpRequest;
import com.ssc.backend.exception.EmailNotVerifiedException;
import com.ssc.backend.service.AuthService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody(required = false) AuthRequestDTO request) {
        if (request == null) {
            return ResponseEntity.badRequest().body("Thông tin đăng ký không được để trống.");
        }
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(authService.register(request));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Đăng ký thất bại.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Username hoặc email đã tồn tại, hoặc dữ liệu không hợp lệ.");
        }
    }

    @PostMapping("/verify-email")
    public ResponseEntity<?> verifyEmail(
            @RequestBody(required = false) VerifyOtpRequest request) {
        try {
            return ResponseEntity.ok(Map.of("message", authService.verifyEmail(request)));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Xác thực email thất bại.");
        }
    }

    @PostMapping("/resend-verification-otp")
    public ResponseEntity<?> resendVerificationOtp(
            @RequestBody(required = false) EmailOnlyRequest request) {
        try {
            return ResponseEntity.ok(Map.of("message", authService.resendVerificationOtp(request)));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Không thể gửi lại mã OTP.");
        }
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<?> forgotPassword(
            @RequestBody(required = false) EmailOnlyRequest request) {
        try {
            return ResponseEntity.ok(Map.of("message", authService.forgotPassword(request)));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Không thể gửi mã OTP đặt lại mật khẩu.");
        }
    }

    @PostMapping("/verify-reset-otp")
    public ResponseEntity<?> verifyResetOtp(
            @RequestBody(required = false) VerifyOtpRequest request) {
        try {
            return ResponseEntity.ok(authService.verifyResetOtp(request));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Mã OTP không hợp lệ.");
        }
    }

    @PostMapping("/reset-password")
    public ResponseEntity<?> resetPassword(
            @RequestBody(required = false) ResetPasswordRequest request) {
        try {
            return ResponseEntity.ok(Map.of("message", authService.resetPassword(request)));
        } catch (ResponseStatusException e) {
            return toErrorResponse(e, "Đặt lại mật khẩu thất bại.");
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody(required = false) AuthRequestDTO request) {
        if (request == null) {
            return ResponseEntity.badRequest().body("Thông tin đăng nhập không được để trống.");
        }
        try {
            return ResponseEntity.ok(authService.login(request));
        } catch (EmailNotVerifiedException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "code", "EMAIL_NOT_VERIFIED",
                    "error", e.getMessage(),
                    "email", e.getEmail() != null ? e.getEmail() : ""
            ));
        } catch (DisabledException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "code", "ACCOUNT_DISABLED",
                    "error", "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
            ));
        } catch (ResponseStatusException e) {
            if (e.getStatusCode() == HttpStatus.FORBIDDEN) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                        "code", "ACCOUNT_DISABLED",
                        "error", e.getReason() != null ? e.getReason() : "Tài khoản đã bị khóa."
                ));
            }
            return toErrorResponse(e, "Đăng nhập thất bại.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<String> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        return ResponseEntity.ok(authService.logout(authHeader));
    }

    private ResponseEntity<String> toErrorResponse(ResponseStatusException e, String fallback) {
        String message = e.getReason() != null ? e.getReason() : fallback;
        return ResponseEntity.status(e.getStatusCode()).body(message);
    }
}