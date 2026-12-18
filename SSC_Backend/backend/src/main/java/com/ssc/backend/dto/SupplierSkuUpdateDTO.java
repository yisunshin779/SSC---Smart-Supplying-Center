package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class SupplierSkuUpdateDTO {
    private BigDecimal baseCost;
    private Integer leadTimeDays;
}