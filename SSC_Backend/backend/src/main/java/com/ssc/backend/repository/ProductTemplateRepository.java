package com.ssc.backend.repository;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ssc.backend.entity.ProductTemplate;
public interface ProductTemplateRepository extends JpaRepository<ProductTemplate, Integer> {
    // Thêm import: java.util.Optional;
    Optional<ProductTemplate> findByTemplateNameIgnoreCase(String templateName);
}