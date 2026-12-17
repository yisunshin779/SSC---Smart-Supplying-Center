package com.ssc.backend.entity;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "Orders")
@Data
public class Order {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Order_ID")
    private Integer orderId;

    // Đổi thành String nếu cột Orders.Customer_ID trong SQL Server là NVARCHAR(100)
    @Column(name = "Customer_ID", nullable = false)
    private Integer customerId;

    @Column(name = "Total_Cost", nullable = false, precision = 18, scale = 2)
    private BigDecimal totalCost;

    @Column(name = "Status", nullable = false, length = 30)
    private String status;

    @Column(name = "Created_At", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.totalCost == null) {
            this.totalCost = BigDecimal.ZERO;
        }
        if (this.status == null) {
            this.status = "PENDING";
        }
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}