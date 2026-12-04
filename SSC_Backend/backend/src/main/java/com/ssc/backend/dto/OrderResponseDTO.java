package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class OrderResponseDTO {
    private Integer orderId;
    private Integer skuId;
    private String templateName;
    private String category;
    private String supplierName;
    private Integer leadTimeDays;
    private Integer quantity;
    private BigDecimal totalCost;
    private String status;
}