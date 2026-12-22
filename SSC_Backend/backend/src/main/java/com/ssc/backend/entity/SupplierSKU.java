package com.ssc.backend.entity;
import java.math.BigDecimal;
import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;

@Entity
@Table(name = "Supplier_SKU")
@Data
public class SupplierSKU {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "SKU_ID")
    private Integer skuId;
    @Column(name = "Template_ID")
    private Integer templateId;
    @Column(name = "Supplier_Name", nullable = false, columnDefinition = "NVARCHAR(255)")
    private String supplierName;
    @Column(name = "Base_Cost")
    private BigDecimal baseCost;
    @Column(name = "Available_Stock")
    private Integer availableStock;
    @Column(name = "In_Production_Stock")
    private Integer inProductionStock;
    @Column(name = "Lead_Time_Days")
    private Integer leadTimeDays;
    @Column(name = "Last_Updated", insertable = false, updatable = false)
    private LocalDateTime lastUpdated;
    @Column(name = "Supplier_Username", length = 100) // bo sung supplier username trong dashboard 
    private String supplierUsername;
    @Column(length = 500)
    private String imageUrl;
    public String getImageUrl() {
        return imageUrl;
    }
    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }
}