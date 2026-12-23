package com.ssc.backend.dto;

import java.time.LocalDateTime;

import com.ssc.backend.entity.Account;

public record AccountProfileDTO(
        Integer id,
        String username,
        String fullName,
        String email,
        String role,
        boolean enabled,
        LocalDateTime createdAt,
        boolean emailVerified
) {
    public static AccountProfileDTO from(Account a) {
        return new AccountProfileDTO(
                a.getId(),
                a.getUsername(),
                a.getFullName(),
                a.getEmail(),
                a.getRole(),
                a.isEnabled(),
                a.getCreatedAt(),
                a.isEmailVerified()
        );
    }
}