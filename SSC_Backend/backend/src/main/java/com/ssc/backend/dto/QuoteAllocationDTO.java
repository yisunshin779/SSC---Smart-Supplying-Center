package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class QuoteAllocationDTO {
    private Integer skuId;
    private String supplierName;
    private Integer allocatedQuantity;
    private Integer leadTimeDays;
    private Integer availableStock;
    private BigDecimal unitCost;
    private BigDecimal subtotal;
}