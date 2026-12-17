package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class QuotePreviewDTO {
    private Integer templateId;
    private String templateName;
    private String category;
    private Integer skuId;
    private String supplierName;
    private Integer quantity;
    private Integer maxLeadTimeDays;
    private Integer leadTimeDays;
    private Integer availableStock;
    private BigDecimal unitCost;
    private BigDecimal totalCost;
}