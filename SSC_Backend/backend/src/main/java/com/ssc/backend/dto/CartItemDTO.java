package com.ssc.backend.dto;

import java.math.BigDecimal;
import java.util.List;

import lombok.Data;

@Data
public class CartItemDTO {
    private String itemKey; // Định dạng "{templateId}:{maxLeadTimeDays}"
    private Integer templateId;
    private String templateName;
    private String category;
    private Integer quantity;
    private Integer maxLeadTimeDays;
    private boolean split;
    private Integer estimatedLeadTimeDays;
    private BigDecimal estimatedAverageUnitCost;
    private BigDecimal estimatedTotalCost;
    private List<QuoteAllocationDTO> allocations;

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
        dto.setSplit(preview.isSplit());
        dto.setEstimatedLeadTimeDays(preview.getEstimatedLeadTimeDays());
        dto.setEstimatedAverageUnitCost(preview.getAverageUnitCost());
        dto.setEstimatedTotalCost(preview.getTotalCost());
        dto.setAllocations(preview.getAllocations());
        return dto;
    }
}