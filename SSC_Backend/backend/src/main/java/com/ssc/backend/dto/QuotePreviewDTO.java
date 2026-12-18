package com.ssc.backend.dto;

import java.math.BigDecimal;
import java.util.List;

import lombok.Data;

@Data
public class QuotePreviewDTO {
    private Integer templateId;
    private String templateName;
    private String category;
    private Integer quantity;
    private Integer maxLeadTimeDays;
    private boolean split;
    private Integer estimatedLeadTimeDays;
    private Integer totalAvailableStock;
    private BigDecimal averageUnitCost;
    private BigDecimal totalCost;
    private List<QuoteAllocationDTO> allocations;
}