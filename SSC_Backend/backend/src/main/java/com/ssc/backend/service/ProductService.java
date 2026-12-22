package com.ssc.backend.service;

import java.util.List;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.repository.ProductTemplateRepository;

@Service
public class ProductService {

    private final ProductTemplateRepository productTemplateRepository;

    public ProductService(ProductTemplateRepository productTemplateRepository) {
        this.productTemplateRepository = productTemplateRepository;
    }

    @Cacheable(value = "products", key = "'all'")
    public List<ProductTemplate> getAllProducts() {
        System.out.println(">>> [CACHE MISS] Đang truy vấn danh mục thiết bị từ SQL Server...");
        return productTemplateRepository.findAll();
    }

    @CacheEvict(value = "products", allEntries = true)
    public ProductTemplate createProduct(ProductTemplate template) {
        System.out.println(">>> [CACHE EVICT] Xóa cache danh mục thiết bị để đồng bộ dữ liệu mới!");
        return productTemplateRepository.save(template);
    }

    public List<ProductTemplate> filterProducts(List<ProductTemplate> all, String q, String category) {
        String keyword = (q == null) ? "" : q.trim().toLowerCase();
        String cat = (category == null) ? "" : category.trim().toLowerCase();

        return all.stream()
            .filter(p -> cat.isEmpty() || "all".equals(cat)
                    || (p.getCategory() != null && p.getCategory().toLowerCase().equals(cat)))
            .filter(p -> keyword.isEmpty()
                    || (p.getTemplateName() != null && p.getTemplateName().toLowerCase().contains(keyword))
                    || (p.getBaseSpecs() != null && p.getBaseSpecs().toLowerCase().contains(keyword)))
            .toList();
    }

    @CacheEvict(value = "products", allEntries = true)
    public ProductTemplate saveAndEvictCache(ProductTemplate template) {
        return productTemplateRepository.save(template);
    }
}
