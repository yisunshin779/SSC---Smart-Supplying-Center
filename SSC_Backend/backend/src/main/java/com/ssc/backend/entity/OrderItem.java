package com.ssc.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "Order_Items")
@Data
public class OrderItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Item_ID")
    private Integer itemId;

    @Column(name = "Order_ID", nullable = false)
    private Integer orderId;

    @Column(name = "SKU_ID", nullable = false)
    private Integer skuId;

    @Column(name = "Template_ID", nullable = false)
    private Integer templateId;

    @Column(name = "Quantity", nullable = false)
    private Integer quantity;

    @Column(name = "Max_Lead_Time_Days", nullable = false)
    private Integer maxLeadTimeDays;

    @Column(name = "Unit_Cost", nullable = false, precision = 18, scale = 2)
    private BigDecimal unitCost;

    @Column(name = "Subtotal", nullable = false, precision = 18, scale = 2)
    private BigDecimal subtotal;

    @Column(name = "Item_Status", nullable = false, length = 30)
    private String itemStatus;

    @Column(name = "Updated_At", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    public void prePersist() {
        if (this.itemStatus == null) {
            this.itemStatus = "PENDING";
        }
        this.updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = LocalDateTime.now();
    }
}