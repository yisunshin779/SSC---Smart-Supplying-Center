package com.ssc.backend.dto;

import java.math.BigDecimal;

import lombok.Data;

@Data
public class CartItemDTO {
    private String itemKey; // Định dạng "{templateId}:{maxLeadTimeDays}"
    private Integer templateId;
    private String templateName;
    private String category;
    private Integer quantity;
    private Integer maxLeadTimeDays;
    private Integer estimatedSkuId;
    private String estimatedSupplierName;
    private Integer estimatedLeadTimeDays;
    private BigDecimal estimatedUnitCost;
    private BigDecimal estimatedTotalCost;

    public static CartItemDTO fromPreview(
            String itemKey,
            int quantity,
            int maxLeadTimeDays,
            QuotePreviewDTO preview) {
        CartItemDTO dto = new CartItemDTO();
        dto.setItemKey(itemKey);
        dto.setTemplateId(preview.getTemplateId());
        dto.setTemplateName(preview.getTemplateName());
        dto.setCategory(preview.getCategory());
        dto.setQuantity(quantity);
        dto.setMaxLeadTimeDays(maxLeadTimeDays);
        dto.setEstimatedSkuId(preview.getSkuId());
        dto.setEstimatedSupplierName(preview.getSupplierName());
        dto.setEstimatedLeadTimeDays(preview.getLeadTimeDays());
        dto.setEstimatedUnitCost(preview.getUnitCost());
        dto.setEstimatedTotalCost(preview.getTotalCost());
        return dto;
    }
}