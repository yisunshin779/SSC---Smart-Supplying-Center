package com.ssc.backend.dto;

public class AuthRequestDTO {
    private String username;
    private String password;
    private String role; // Dùng khi đăng ký (chỉ cho phép ROLE_CUSTOMER, ROLE_SUPPLIER)
    private String email; // Bắt buộc khi đăng ký
    private String fullName; // Tùy chọn khi đăng ký

    public AuthRequestDTO() {
    }

    public AuthRequestDTO(String username, String password, String role) {
        this.username = username;
        this.password = password;
        this.role = role;
    }

    public AuthRequestDTO(String username, String password, String role, String email, String fullName) {
        this.username = username;
        this.password = password;
        this.role = role;
        this.email = email;
        this.fullName = fullName;
    }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
}