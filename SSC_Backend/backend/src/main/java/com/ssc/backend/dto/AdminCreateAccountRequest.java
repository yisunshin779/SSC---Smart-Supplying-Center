package com.ssc.backend.dto;

public record AdminCreateAccountRequest(
        String username,
        String password,
        String role,
        String fullName,
        String email
) {}