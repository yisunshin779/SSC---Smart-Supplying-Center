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
            .cors(Customizer.withDefaults()) // Tự động nạp Bean CorsConfigurationSource từ CorsConfig
            .csrf(csrf -> csrf.disable())    // Tắt CSRF vì dùng JWT Stateless
            .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(auth -> auth
                 // 1. CORS preflight, Auth và luồng báo lỗi chuẩn
                .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                .requestMatchers("/api/auth/**", "/error").permitAll()

                // 2. Danh mục sản phẩm & lọc (đọc công khai từ Redis Cache; ghi chỉ Admin)
                .requestMatchers(HttpMethod.GET, "/api/products", "/api/products/**").permitAll()
                .requestMatchers("/api/products", "/api/products/**").hasRole("ADMIN")

                // 3. Giỏ hàng tạm trên Redis (chỉ Khách hàng)
                .requestMatchers("/api/cart", "/api/cart/**").hasRole("CUSTOMER")

                // 4. Luồng Đơn hàng & Vòng đời Order_Items (đặt rule cụ thể lên trên)
                .requestMatchers(HttpMethod.POST, "/api/orders/preview").hasRole("CUSTOMER")
                .requestMatchers(HttpMethod.PUT, "/api/orders/items/*/cancel").hasRole("CUSTOMER")
                .requestMatchers("/api/orders/supplier", "/api/orders/supplier/**").hasRole("SUPPLIER")
                .requestMatchers("/api/supplier/catalog", "/api/supplier/catalog/**").hasRole("SUPPLIER")
                .requestMatchers(HttpMethod.POST, "/api/orders").hasRole("CUSTOMER")
                .requestMatchers(HttpMethod.GET, "/api/orders/my").hasRole("CUSTOMER")

                // 5. Các nhóm API riêng của Nhà cung ứng và Quản trị
                .requestMatchers("/api/supplier", "/api/supplier/**").hasAnyRole("SUPPLIER", "ADMIN")
                .requestMatchers("/api/admin", "/api/admin/**").hasRole("ADMIN")

                .requestMatchers(HttpMethod.GET, "/uploads/**").permitAll()
                .anyRequest().authenticated()
            )
            .addFilterBefore(jwtAuthenticationFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}