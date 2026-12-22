package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class SupplierCatalogSkuDTO {
    private Integer skuId;
    private Integer templateId;
    private String templateName;
    private String category;
    private String baseSpecs;
    private String supplierName;
    private String supplierUsername;
    private BigDecimal baseCost;
    private Integer availableStock;
    private Integer inProductionStock;
    private Integer leadTimeDays;
    private String imageUrl;
    private String templateImageUrl;
}