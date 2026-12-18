package com.ssc.backend.repository;
import com.ssc.backend.entity.ProductTemplate;
import org.springframework.data.jpa.repository.JpaRepository;
public interface ProductTemplateRepository extends JpaRepository<ProductTemplate, Integer> {
    // Thêm import: java.util.Optional;
    Optional<ProductTemplate> findByTemplateNameIgnoreCase(String templateName);
}