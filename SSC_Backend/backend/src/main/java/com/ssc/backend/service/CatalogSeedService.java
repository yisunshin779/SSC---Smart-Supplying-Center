package com.ssc.backend.service;

import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

@Service
public class CatalogSeedService {

    private static final Logger log = LoggerFactory.getLogger(CatalogSeedService.class);
    private static final String SEED_PATH = "seed/catalog-seed.json";

    public record SeedSku(
            String supplierUsername,
            String supplierName,
            BigDecimal baseCost,
            Integer availableStock,
            Integer leadTimeDays) {}

    public record SeedProduct(
            String templateName,
            String category,
            String baseSpecs,
            String imageUrl,
            List<SeedSku> skus) {}

    private final JsonMapper jsonMapper;
    private final ProductTemplateRepository productTemplateRepository;
    private final SupplierSKURepository supplierSKURepository;
    private final ProductService productService;

    public CatalogSeedService(
            JsonMapper jsonMapper,
            ProductTemplateRepository productTemplateRepository,
            SupplierSKURepository supplierSKURepository,
            ProductService productService) {
        this.jsonMapper = jsonMapper;
        this.productTemplateRepository = productTemplateRepository;
        this.supplierSKURepository = supplierSKURepository;
        this.productService = productService;
    }

    @Transactional
    public void seedCatalog() {
        ClassPathResource resource = new ClassPathResource(SEED_PATH);
        if (!resource.exists()) {
            log.warn("Không tìm thấy file seed tại classpath:{}", SEED_PATH);
            return;
        }

        List<SeedProduct> seedProducts;
        try (InputStream is = resource.getInputStream()) {
            seedProducts = jsonMapper.readValue(is, new TypeReference<>() {});
        } catch (IOException | JacksonException ex) {
            throw new IllegalStateException("Không thể đọc dữ liệu seed từ " + SEED_PATH, ex);
        }

        int insertedTemplates = 0;
        int updatedImages = 0;
        int insertedSkus = 0;

        for (SeedProduct sp : seedProducts) {
            ProductTemplate template = productTemplateRepository
                    .findByTemplateNameIgnoreCase(sp.templateName().trim())
                    .orElse(null);

            String normalizedImageUrl = (sp.imageUrl() != null && !sp.imageUrl().isBlank())
                    ? sp.imageUrl().trim()
                    : null;

            if (template == null) {
                ProductTemplate newTemplate = new ProductTemplate();
                newTemplate.setTemplateName(sp.templateName().trim());
                newTemplate.setCategory(sp.category().trim());
                newTemplate.setBaseSpecs(sp.baseSpecs() != null ? sp.baseSpecs().trim() : "");
                newTemplate.setImageUrl(normalizedImageUrl);
                // Gọi qua ProductService để tự xóa cache Redis "products" khi có mẫu mới
                template = productService.createProduct(newTemplate);
                insertedTemplates++;
            } else if ((template.getImageUrl() == null || template.getImageUrl().isBlank())
                    && normalizedImageUrl != null) {
                template.setImageUrl(normalizedImageUrl);
                // Lưu lại và xóa cache Redis "products" để API trả về imageUrl mới
                template = productService.createProduct(template);
                updatedImages++;
            }

            if (sp.skus() == null) {
                continue;
            }

            for (SeedSku s : sp.skus()) {
                boolean exists = supplierSKURepository
                        .findByTemplateIdAndSupplierUsername(template.getTemplateId(), s.supplierUsername())
                        .isPresent();
                if (exists) {
                    continue;
                }

                SupplierSKU sku = new SupplierSKU();
                sku.setTemplateId(template.getTemplateId());
                sku.setSupplierUsername(s.supplierUsername());
                sku.setSupplierName(s.supplierName());
                sku.setBaseCost(s.baseCost());
                sku.setAvailableStock(s.availableStock());
                sku.setInProductionStock(0);
                sku.setLeadTimeDays(s.leadTimeDays());
                supplierSKURepository.save(sku);
                insertedSkus++;
            }
        }

        log.info("Hoàn tất seed catalog SSC: +{} mẫu thiết bị mới, +{} mẫu bổ sung ảnh, +{} SKU mới.",
                insertedTemplates, updatedImages, insertedSkus);
    }
}