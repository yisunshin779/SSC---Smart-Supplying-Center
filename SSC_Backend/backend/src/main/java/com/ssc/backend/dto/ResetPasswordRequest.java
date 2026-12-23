package com.ssc.backend.dto;

public record ResetPasswordRequest(String email, String resetToken, String newPassword) {}