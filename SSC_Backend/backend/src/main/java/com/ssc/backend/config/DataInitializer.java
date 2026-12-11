package com.ssc.backend.config;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.ssc.backend.entity.Account;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Configuration
public class DataInitializer {

    @Bean
    CommandLineRunner initDefaultData(
            AccountRepository accountRepository,
            ProductTemplateRepository productTemplateRepository,
            SupplierSKURepository supplierSKURepository,
            PasswordEncoder passwordEncoder) {
        return args -> {
            // 1. Khởi tạo tài khoản Admin, Khách hàng mẫu & 3 Nhà cung ứng
            createAccountIfNotExists(accountRepository, passwordEncoder, "admin_ssc", "Admin@2026", "ROLE_ADMIN");
            createAccountIfNotExists(accountRepository, passwordEncoder, "customer_01", "Customer@123", "ROLE_CUSTOMER");
            createAccountIfNotExists(accountRepository, passwordEncoder, "supplier_bacninh", "Supplier@123", "ROLE_SUPPLIER");
            createAccountIfNotExists(accountRepository, passwordEncoder, "supplier_hcm", "Supplier@123", "ROLE_SUPPLIER");
            createAccountIfNotExists(accountRepository, passwordEncoder, "supplier_danang", "Supplier@123", "ROLE_SUPPLIER");

            // 2. Khởi tạo 3 mẫu thiết bị chuẩn nếu bảng Product_Template đang trống
            List<ProductTemplate> templates;
            if (productTemplateRepository.count() == 0) {
                templates = productTemplateRepository.saveAll(List.of(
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
            } else {
                templates = productTemplateRepository.findAll();
            }

            // 3. Khởi tạo 4 cấu hình năng lực xưởng với Supplier_Username chuẩn
            if (supplierSKURepository.count() == 0 && templates.size() >= 3) {
                Integer workstationId = templates.get(0).getTemplateId();
                Integer monitorId = templates.get(1).getTemplateId();
                Integer iotId = templates.get(2).getTemplateId();

                SupplierSKU sku1 = buildSku(
                        workstationId, "Xưởng CNC Bắc Ninh", "supplier_bacninh",
                        new BigDecimal("18500000"), 100, 0, 12
                );
                SupplierSKU sku2 = buildSku(
                        workstationId, "Tổ hợp Điện tử Thủ Đức", "supplier_hcm",
                        new BigDecimal("21000000"), 40, 0, 4
                );
                SupplierSKU sku3 = buildSku(
                        monitorId, "Tổ hợp Điện tử Thủ Đức", "supplier_hcm",
                        new BigDecimal("6200000"), 60, 0, 5
                );
                SupplierSKU sku4 = buildSku(
                        iotId, "Xưởng Mạch nhúng Đà Nẵng", "supplier_danang",
                        new BigDecimal("1450000"), 8, 2, 3
                );

                supplierSKURepository.saveAll(List.of(sku1, sku2, sku3, sku4));
                System.out.println(">>> Đã khởi tạo 4 cấu hình năng lực xưởng vào bảng Supplier_SKU!");
            }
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

    private SupplierSKU buildSku(
            Integer templateId,
            String supplierName,
            String supplierUsername,
            BigDecimal baseCost,
            Integer availableStock,
            Integer inProductionStock,
            Integer leadTimeDays) {
        SupplierSKU sku = new SupplierSKU();
        sku.setTemplateId(templateId);
        sku.setSupplierName(supplierName);
        sku.setSupplierUsername(supplierUsername);
        sku.setBaseCost(baseCost);
        sku.setAvailableStock(availableStock);
        sku.setInProductionStock(inProductionStock);
        sku.setLeadTimeDays(leadTimeDays);
        return sku;
    }
}