package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.dto.AccountProfileDTO;
import com.ssc.backend.dto.AdminCreateAccountRequest;
import com.ssc.backend.dto.AdminUpdateAccountStatusRequest;
import com.ssc.backend.service.AccountService;

@RestController
@RequestMapping("/api/admin/accounts")
public class AdminAccountController {

    private final AccountService accountService;

    public AdminAccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public ResponseEntity<List<AccountProfileDTO>> listAccounts(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean enabled) {
        return ResponseEntity.ok(accountService.searchAccounts(keyword, role, enabled));
    }

    @PostMapping
    public ResponseEntity<AccountProfileDTO> createAccount(
            @RequestBody AdminCreateAccountRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.createAccountByAdmin(request));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<AccountProfileDTO> updateStatus(
            Authentication auth,
            @PathVariable Integer id,
            @RequestBody AdminUpdateAccountStatusRequest request) {
        Boolean enabled = request != null ? request.enabled() : null;
        return ResponseEntity.ok(accountService.updateAccountEnabled(auth.getName(), id, enabled));
    }
}