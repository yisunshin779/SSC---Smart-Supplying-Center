package com.ssc.backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import lombok.Data;

@Data
public class OrderResponseDTO {
    private Integer orderId;
    private Integer customerId;
    private String customerUsername;
    private BigDecimal totalCost;
    private String status;
    private LocalDateTime createdAt;
    private List<OrderItemResponseDTO> items;
}