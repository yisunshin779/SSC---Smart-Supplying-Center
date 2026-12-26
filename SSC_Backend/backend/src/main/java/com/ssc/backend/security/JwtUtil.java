package com.ssc.backend.security;

import java.nio.charset.StandardCharsets;
import java.util.Date;

import javax.crypto.SecretKey;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.ExpiredJwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

@Component
public class JwtUtil {

    private final SecretKey secretKey;
    private final long expirationTimeMs;

    // Đọc từ application.properties (liên kết với JWT_SECRET và JWT_EXPIRATION_MS)
    public JwtUtil(
            @Value("${jwt.secret:}") String secret,
            @Value("${jwt.expiration-ms:86400000}") long expirationTimeMs) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException(
                    "Thiếu cấu hình JWT_SECRET (jwt.secret). Vui lòng khai báo trong .env hoặc biến môi trường.");
        }
        byte[] keyBytes = secret.trim().getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalStateException(
                    "JWT_SECRET phải dài tối thiểu 32 byte (256-bit) cho HMAC-SHA.");
        }
        if (expirationTimeMs <= 0) {
            throw new IllegalStateException("JWT_EXPIRATION_MS phải lớn hơn 0.");
        }
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationTimeMs = expirationTimeMs;
    }

    // 1. Sinh JWT Token chứa username và role
    public String generateToken(String username, String role) {
        long now = System.currentTimeMillis();
        return Jwts.builder()
                .subject(username)
                .claim("role", role)
                .issuedAt(new Date(now))
                .expiration(new Date(now + expirationTimeMs))
                .signWith(secretKey)
                .compact();
    }

    // 2. Giải mã toàn bộ nội dung (Claims) từ Token
    private Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    // 3. Lấy username từ Token
    public String extractUsername(String token) {
        return extractAllClaims(token).getSubject();
    }

    // 4. Lấy role từ Token
    public String extractRole(String token) {
        return extractAllClaims(token).get("role", String.class);
    }

    // 5. Kiểm tra Token còn hạn và đúng chữ ký không
    public boolean validateToken(String token) {
        try {
            extractAllClaims(token);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // 6. Thời gian sống còn lại (ms) để đặt TTL cho Redis blacklist
    public long getRemainingExpirationMillis(String token) {
        try {
            Date expiration = extractAllClaims(token).getExpiration();
            long remaining = expiration.getTime() - System.currentTimeMillis();
            return Math.max(remaining, 0L);
        } catch (ExpiredJwtException e) {
            return 0L;
        }
    }
}