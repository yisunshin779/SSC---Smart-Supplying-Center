package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class SupplierProductCreateDTO {
    private String templateName;
    private String category;
    private String baseSpecs;
    private String supplierName; // Chỉ dùng nếu xưởng chưa có SKU nào để kế thừa tên
    private BigDecimal baseCost;
    private Integer availableStock;
    private Integer leadTimeDays;
    private String imageUrl;
}