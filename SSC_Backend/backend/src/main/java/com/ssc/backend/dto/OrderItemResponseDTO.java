package com.ssc.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import lombok.Data;

@Data
public class OrderItemResponseDTO {
    private Integer itemId;
    private Integer orderId;
    private String orderStatus;
    private LocalDateTime orderCreatedAt;
    private String customerUsername;
    private Integer skuId;
    private Integer templateId;
    private String templateName;
    private String category;
    private String supplierName;
    private String supplierUsername;
    private Integer leadTimeDays;
    private Integer maxLeadTimeDays;
    private Integer quantity;
    private BigDecimal unitCost;
    private BigDecimal subtotal;
    private String itemStatus;
    private LocalDateTime updatedAt;
}