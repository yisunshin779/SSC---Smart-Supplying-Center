package com.ssc.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.ssc.backend.security.JwtAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;

    public SecurityConfig(JwtAuthenticationFilter jwtAuthenticationFilter) {
        this.jwtAuthenticationFilter = jwtAuthenticationFilter;
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
            .cors(Customizer.withDefaults())
            .csrf(csrf -> csrf.disable())
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                // 1. CORS preflight, Auth, ảnh upload và luồng báo lỗi chuẩn
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers(HttpMethod.POST,
                        "/api/auth/login",
                        "/api/auth/register",
                        "/api/auth/logout",
                        "/api/auth/verify-email",
                        "/api/auth/resend-verification-otp",
                        "/api/auth/forgot-password",
                        "/api/auth/verify-reset-otp",
                        "/api/auth/reset-password"
                ).permitAll()
                .requestMatchers(
            HttpMethod.GET,
            "/api/products", "/api/products/**",
            "/api/products/categories", "/api/products/categories/**"
        ).permitAll()
                .requestMatchers("/error").permitAll()

                // 2. Danh mục sản phẩm & lọc (đọc công khai; ghi chỉ Hệ thống)
                .requestMatchers(HttpMethod.GET, "/api/products", "/api/products/**").permitAll()
                .requestMatchers("/api/products", "/api/products/**").hasRole("ADMIN")

                // 3. Giỏ hàng tạm trên Redis (chỉ Khách hàng)
                .requestMatchers("/api/cart", "/api/cart/**").hasRole("CUSTOMER")

                // 4. Luồng Đơn hàng & Vòng đời Order_Items (rule cụ thể đặt lên trên)
                .requestMatchers(HttpMethod.POST, "/api/orders/preview").hasRole("CUSTOMER")
                .requestMatchers(HttpMethod.PUT, "/api/orders/items/*/cancel").hasRole("CUSTOMER")
                .requestMatchers("/api/orders/supplier", "/api/orders/supplier/**").hasRole("SUPPLIER")
                .requestMatchers("/api/supplier/catalog", "/api/supplier/catalog/**").hasRole("SUPPLIER")
                .requestMatchers(HttpMethod.POST, "/api/orders").hasRole("CUSTOMER")
                .requestMatchers(HttpMethod.GET, "/api/orders/my").hasRole("CUSTOMER")

                // 5. Hồ sơ cá nhân (cả 3 vai trò) và các nhóm API riêng của Nhà cung ứng / Hệ thống
                .requestMatchers("/api/account", "/api/account/**").authenticated()
                .requestMatchers("/api/supplier", "/api/supplier/**").hasAnyRole("SUPPLIER", "ADMIN")
                .requestMatchers("/api/admin", "/api/admin/**").hasRole("ADMIN")

                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}