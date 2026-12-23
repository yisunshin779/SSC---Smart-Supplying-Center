package com.ssc.backend.dto;

public record ChangePasswordRequest(String currentPassword, String newPassword) {}