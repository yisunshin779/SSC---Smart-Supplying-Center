package com.ssc.backend.config;

import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.ssc.backend.entity.Account;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.service.CatalogSeedService;

@Configuration
public class DataInitializer {

    private static final List<String> SUPPLIER_USERNAMES = List.of(
            "supplier_bacninh",
            "supplier_hcm",
            "supplier_danang",
            "supplier_haiphong",
            "supplier_binhduong",
            "supplier_dongnai",
            "supplier_thainguyen",
            "supplier_vinhphuc",
            "supplier_haiduong",
            "supplier_cantho"
    );

    @Bean
    CommandLineRunner initDefaultData(
            AccountRepository accountRepository,
            PasswordEncoder passwordEncoder,
            CatalogSeedService catalogSeedService) {
        return args -> {
            // 1. Khởi tạo tài khoản Admin, Khách hàng mẫu & 10 Nhà cung ứng
            createAccountIfNotExists(accountRepository, passwordEncoder, "admin_ssc", "Admin@2026", "ROLE_ADMIN");
            createAccountIfNotExists(accountRepository, passwordEncoder, "customer_01", "Customer@123", "ROLE_CUSTOMER");

            for (String supplierUsername : SUPPLIER_USERNAMES) {
                createAccountIfNotExists(
                        accountRepository,
                        passwordEncoder,
                        supplierUsername,
                        "Supplier@123",
                        "ROLE_SUPPLIER"
                );
            }

            // 2. Nạp 7 mẫu thiết bị & 53 SKU từ classpath:seed/catalog-seed.json (idempotent)
            catalogSeedService.seedCatalog();
        };
    }

    private Account createAccountIfNotExists(
            AccountRepository repo,
            PasswordEncoder encoder,
            String username,
            String rawPassword,
            String role) {
        return repo.findByUsername(username).orElseGet(() -> {
            Account acc = new Account();
            acc.setUsername(username);
            acc.setPassword(encoder.encode(rawPassword));
            acc.setRole(role);
            return repo.save(acc);
        });
    }
}