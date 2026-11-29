package com.ssc.backend.config;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.ssc.backend.entity.Account;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.repository.ProductTemplateRepository;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner initDefaultData(
            AccountRepository accountRepository,
            ProductTemplateRepository productTemplateRepository,
            PasswordEncoder passwordEncoder) {
        return args -> {
            // 1. Khởi tạo tài khoản Admin mặc định
            String defaultAdmin = "admin_ssc";
            if (accountRepository.findByUsername(defaultAdmin).isEmpty()) {
                Account admin = new Account();
                admin.setUsername(defaultAdmin);
                admin.setPassword(passwordEncoder.encode("Admin@2026"));
                admin.setRole("ROLE_ADMIN");
                accountRepository.save(admin);
                System.out.println(">>> Đã khởi tạo tài khoản Quản trị mặc định: " + defaultAdmin);
            }

            // 2. Khởi tạo danh mục mẫu thiết bị C2M nếu bảng Product_Template đang trống
            if (productTemplateRepository.count() == 0) {
                productTemplateRepository.saveAll(List.of(
                    new ProductTemplate(
                        "SSC Workstation X1",
                        "Laptop",
                        "Core Ultra 7, 32GB RAM, SSD 1TB, Vỏ nhôm CNC nguyên khối"
                    ),
                    new ProductTemplate(
                        "Màn hình SSC ProView 4K",
                        "Màn hình",
                        "27 inch IPS, 100% sRGB, chuẩn màu đồ họa, USB-C 90W"
                    ),
                    new ProductTemplate(
                        "Bộ điều khiển IoT SSC-Core",
                        "Mạch nhúng",
                        "ARM Cortex-M7, Wi-Fi 6, hỗ trợ tùy biến chân GPIO công nghiệp"
                    )
                ));
                System.out.println(">>> Đã khởi tạo 3 mẫu thiết bị vào bảng Product_Template!");
            }
        };
    }
}