package com.ssc.backend.controller;

import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.dto.AccountProfileDTO;
import com.ssc.backend.dto.ChangePasswordRequest;
import com.ssc.backend.dto.UpdateProfileRequest;
import com.ssc.backend.service.AccountService;

@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping("/me")
    public ResponseEntity<AccountProfileDTO> getMyProfile(Authentication auth) {
        return ResponseEntity.ok(accountService.getMyProfile(auth.getName()));
    }

    @PutMapping("/me")
    public ResponseEntity<AccountProfileDTO> updateMyProfile(
            Authentication auth,
            @RequestBody UpdateProfileRequest request) {
        return ResponseEntity.ok(accountService.updateMyProfile(auth.getName(), request));
    }

    @PutMapping("/me/password")
    public ResponseEntity<Map<String, String>> changePassword(
            Authentication auth,
            @RequestBody ChangePasswordRequest request) {
        accountService.changePassword(auth.getName(), request);
        return ResponseEntity.ok(Map.of("message", "Đổi mật khẩu thành công."));
    }
}