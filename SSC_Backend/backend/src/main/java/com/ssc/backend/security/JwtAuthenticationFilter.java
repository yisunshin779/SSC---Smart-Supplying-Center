package com.ssc.backend.security;

import java.io.IOException;
import java.util.Collections;
import java.util.Optional;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.ssc.backend.entity.Account;
import com.ssc.backend.repository.AccountRepository;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BLACKLIST_PREFIX = "blacklist:";

    private final JwtUtil jwtUtil;
    private final StringRedisTemplate redisTemplate;
    private final AccountRepository accountRepository;

    public JwtAuthenticationFilter(JwtUtil jwtUtil,
                                   StringRedisTemplate redisTemplate,
                                   AccountRepository accountRepository) {
        this.jwtUtil = jwtUtil;
        this.redisTemplate = redisTemplate;
        this.accountRepository = accountRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        // Bỏ qua CORS preflight, trang lỗi nội bộ và các endpoint login/register/logout
        String path = request.getServletPath();
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())
                || "/error".equals(path)
                || "/api/auth/login".equals(path)
                || "/api/auth/register".equals(path)
                || "/api/auth/logout".equals(path)) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            String token = authHeader.substring(7);

            // 1. Chặn ngay nếu token đã nằm trong Redis Blacklist (đã đăng xuất)
            if (Boolean.TRUE.equals(redisTemplate.hasKey(BLACKLIST_PREFIX + token))) {
                writeJsonError(
                        response,
                        HttpServletResponse.SC_UNAUTHORIZED,
                        "TOKEN_REVOKED",
                        "Token đã bị vô hiệu hóa do đăng xuất. Vui lòng đăng nhập lại."
                );
                return;
            }

            // 2. Xác thực chữ ký & thời hạn JWT
            if (jwtUtil.validateToken(token)) {
                String username = jwtUtil.extractUsername(token);
                if (username == null || username.isBlank()) {
                    writeJsonError(
                            response,
                            HttpServletResponse.SC_UNAUTHORIZED,
                            "INVALID_TOKEN",
                            "Token không hợp lệ. Vui lòng đăng nhập lại."
                    );
                    return;
                }

                // 3. Đối chiếu trạng thái thực tế trong DB (dùng unique index của username)
                Optional<Account> accountOpt = accountRepository.findByUsername(username);
                if (accountOpt.isEmpty()) {
                    writeJsonError(
                            response,
                            HttpServletResponse.SC_UNAUTHORIZED,
                            "ACCOUNT_NOT_FOUND",
                            "Tài khoản không còn tồn tại. Vui lòng đăng nhập lại."
                    );
                    return;
                }

                Account account = accountOpt.get();
                if (!account.isEnabled()) {
                    writeJsonError(
                            response,
                            HttpServletResponse.SC_FORBIDDEN,
                            "ACCOUNT_DISABLED",
                            "Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống."
                    );
                    return;
                }

                // Lấy role trực tiếp từ DB thay vì tin cứng claim trong token cũ
                String role = account.getRole();
                if (role == null || role.isBlank()) {
                    writeJsonError(
                            response,
                            HttpServletResponse.SC_FORBIDDEN,
                            "ROLE_MISSING",
                            "Tài khoản chưa được gán vai trò hợp lệ."
                    );
                    return;
                }

                UsernamePasswordAuthenticationToken authToken = new UsernamePasswordAuthenticationToken(
                        account.getUsername(),
                        null,
                        Collections.singletonList(new SimpleGrantedAuthority(role))
                );
                SecurityContextHolder.getContext().setAuthentication(authToken);
            }
        }

        filterChain.doFilter(request, response);
    }

    private void writeJsonError(HttpServletResponse response,
                                int status,
                                String code,
                                String message) throws IOException {
        SecurityContextHolder.clearContext();
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().write(
                "{\"code\":\"" + code + "\",\"error\":\"" + message + "\"}"
        );
    }
}