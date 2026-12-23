package com.ssc.backend.controller;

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
import com.ssc.backend.service.AuthService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<String> register(
            @RequestBody(required = false) AuthRequestDTO request) {
        if (request == null) {
            return ResponseEntity.badRequest().body("Thông tin đăng ký không được để trống.");
        }
        try {
            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(authService.register(request));
        } catch (ResponseStatusException e) {
            String message = e.getReason() != null ? e.getReason() : "Đăng ký thất bại.";
            return ResponseEntity.status(e.getStatusCode()).body(message);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (DataIntegrityViolationException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body("Username hoặc email đã tồn tại, hoặc dữ liệu không hợp lệ.");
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
        } catch (DisabledException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body("Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống.");
        } catch (ResponseStatusException e) {
            String message = e.getReason() != null ? e.getReason() : "Đăng nhập thất bại.";
            return ResponseEntity.status(e.getStatusCode()).body(message);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<String> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        return ResponseEntity.ok(authService.logout(authHeader));
    }
}