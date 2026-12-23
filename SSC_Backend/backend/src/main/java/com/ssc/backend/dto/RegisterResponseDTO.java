// RegisterResponseDTO.java
package com.ssc.backend.dto;

public record RegisterResponseDTO(
        String message,
        String username,
        String email,
        boolean requiresVerification
) {}