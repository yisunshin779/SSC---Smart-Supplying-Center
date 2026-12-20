package com.ssc.backend.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "Product_Template")
@Data
@NoArgsConstructor
public class ProductTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "Template_ID")
    private Integer templateId;

    @Column(name = "Template_Name", nullable = false, columnDefinition = "NVARCHAR(255)")
    private String templateName;

    @Column(name = "Category", nullable = false, columnDefinition = "NVARCHAR(100)")
    private String category;

    @Column(name = "Base_Specs", columnDefinition = "NVARCHAR(MAX)")
    private String baseSpecs;

    @Column(name = "Created_At", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(length = 500)
    private String imageUrl;

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    // Constructor phục vụ khởi tạo dữ liệu mẫu trong DataInitializer
    public ProductTemplate(String templateName, String category, String baseSpecs) {
        this.templateName = templateName;
        this.category = category;
        this.baseSpecs = baseSpecs;
    }
}