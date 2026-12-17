package com.ssc.backend.dto;

import lombok.Data;

@Data
public class QuoteRequestDTO {
    private Integer templateId;
    private Integer quantity;
    private Integer maxLeadTimeDays;
}