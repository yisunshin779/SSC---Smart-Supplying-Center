package com.ssc.backend.service;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.SupplierCatalogSkuDTO;
import com.ssc.backend.dto.SupplierProductCreateDTO;
import com.ssc.backend.dto.SupplierSkuCreateDTO;
import com.ssc.backend.dto.SupplierSkuUpdateDTO;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Service
public class SupplierCatalogService {

    private final ProductTemplateRepository productTemplateRepository;
    private final SupplierSKURepository supplierSKURepository;
    private final ProductService productService;

    public SupplierCatalogService(
            ProductTemplateRepository productTemplateRepository,
            SupplierSKURepository supplierSKURepository,
            ProductService productService) {
        this.productTemplateRepository = productTemplateRepository;
        this.supplierSKURepository = supplierSKURepository;
        this.productService = productService;
    }

    @Transactional(readOnly = true)
    public List<SupplierCatalogSkuDTO> getMySkus(String supplierUsername) {
        List<SupplierSKU> skus = supplierSKURepository.findBySupplierUsername(supplierUsername);
        if (skus.isEmpty()) {
            return List.of();
        }

        Set<Integer> templateIds = skus.stream()
                .map(SupplierSKU::getTemplateId)
                .collect(Collectors.toSet());
        Map<Integer, ProductTemplate> templateMap = productTemplateRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(ProductTemplate::getTemplateId, Function.identity()));

        return skus.stream()
                .sorted(Comparator.comparing(SupplierSKU::getSkuId))
                .map(sku -> toDTO(sku, templateMap.get(sku.getTemplateId())))
                .toList();
    }

    @Transactional
    public SupplierCatalogSkuDTO registerSkuForExistingTemplate(
            String supplierUsername,
            SupplierSkuCreateDTO req) {
        if (req == null || req.getTemplateId() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn mẫu thiết bị.");
        }
        validateSkuTerms(req.getBaseCost(), req.getLeadTimeDays());
        validateInitialStock(req.getAvailableStock());
        String normalizedImageUrl = normalizeImageUrl(req.getImageUrl());

        ProductTemplate template = productTemplateRepository.findById(req.getTemplateId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy mẫu thiết bị #" + req.getTemplateId() + "."
                ));

        if (supplierSKURepository
                .findByTemplateIdAndSupplierUsername(req.getTemplateId(), supplierUsername)
                .isPresent()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Xưởng của bạn đã đăng ký mẫu thiết bị này rồi. Hãy cập nhật giá hoặc điều chỉnh tồn kho trực tiếp."
            );
        }

        SupplierSKU sku = new SupplierSKU();
        sku.setTemplateId(template.getTemplateId());
        sku.setSupplierUsername(supplierUsername);
        sku.setSupplierName(resolveSupplierName(supplierUsername, req.getSupplierName()));
        sku.setBaseCost(req.getBaseCost());
        sku.setAvailableStock(req.getAvailableStock());
        sku.setInProductionStock(0);
        sku.setLeadTimeDays(req.getLeadTimeDays());
        sku.setImageUrl(normalizedImageUrl);

        return toDTO(supplierSKURepository.save(sku), template);
    }

    @Transactional
    public SupplierCatalogSkuDTO createProductAndRegisterSku(
            String supplierUsername,
            SupplierProductCreateDTO req) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Dữ liệu sản phẩm đang trống.");
        }

        String trimmedName = trimToNull(req.getTemplateName());
        String trimmedCategory = trimToNull(req.getCategory());
        if (trimmedName == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tên mẫu thiết bị không được để trống.");
        }
        if (trimmedCategory == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Danh mục thiết bị không được để trống.");
        }

        // Kiểm tra toàn bộ thông số SKU và URL ảnh trước khi gọi createProduct để tránh xóa cache Redis thừa
        validateSkuTerms(req.getBaseCost(), req.getLeadTimeDays());
        validateInitialStock(req.getAvailableStock());
        String normalizedImageUrl = normalizeImageUrl(req.getImageUrl());

        Optional<ProductTemplate> duplicate = productTemplateRepository.findByTemplateNameIgnoreCase(trimmedName);
        if (duplicate.isPresent()) {
            ProductTemplate existing = duplicate.get();
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Mẫu thiết bị '" + existing.getTemplateName() + "' đã tồn tại (#"
                            + existing.getTemplateId() + "). Hãy đăng ký cung ứng vào mẫu có sẵn để tham gia định tuyến và tách đơn."
            );
        }

        ProductTemplate template = new ProductTemplate();
        template.setTemplateName(trimmedName);
        template.setCategory(trimmedCategory);
        template.setBaseSpecs(req.getBaseSpecs() != null ? req.getBaseSpecs().trim() : "");
        template.setImageUrl(normalizedImageUrl);

        // Gọi qua ProductService để tự động kích hoạt @CacheEvict("products") trên Redis
        ProductTemplate savedTemplate = productService.createProduct(template);

        SupplierSKU sku = new SupplierSKU();
        sku.setTemplateId(savedTemplate.getTemplateId());
        sku.setSupplierUsername(supplierUsername);
        sku.setSupplierName(resolveSupplierName(supplierUsername, req.getSupplierName()));
        sku.setBaseCost(req.getBaseCost());
        sku.setAvailableStock(req.getAvailableStock());
        sku.setInProductionStock(0);
        sku.setLeadTimeDays(req.getLeadTimeDays());
        sku.setImageUrl(normalizedImageUrl);

        return toDTO(supplierSKURepository.save(sku), savedTemplate);
    }

    @Transactional
    public SupplierCatalogSkuDTO updateSkuImage(
            String supplierUsername,
            Integer skuId,
            String rawImageUrl) {
        SupplierSKU sku = findOwnedSkuForUpdate(supplierUsername, skuId);
        String oldSkuImage = trimToNull(sku.getImageUrl());
        String newSkuImage = normalizeImageUrl(rawImageUrl);

        sku.setImageUrl(newSkuImage);
        SupplierSKU saved = supplierSKURepository.save(sku);

        ProductTemplate template = productTemplateRepository.findById(saved.getTemplateId()).orElse(null);
        // Nếu xưởng là nhà cung ứng duy nhất của mẫu, đồng bộ ảnh mẫu chung khi sửa/xóa ảnh đã gắn từ lúc tạo mẫu
        if (template != null && supplierSKURepository.countByTemplateId(template.getTemplateId()) == 1) {
            String oldTemplateImage = trimToNull(template.getImageUrl());
            boolean deletingSyncedImage = (newSkuImage == null
                    && oldSkuImage != null
                    && oldSkuImage.equals(oldTemplateImage));
            boolean updatingSoleImage = (newSkuImage != null
                    && (oldTemplateImage == null || oldTemplateImage.equals(oldSkuImage)));
            if (deletingSyncedImage || updatingSoleImage) {
                template.setImageUrl(newSkuImage);
                template = productService.saveAndEvictCache(template);
            }
        }

        return toDTO(saved, template);
    }

    @Transactional
    public SupplierCatalogSkuDTO updateSkuTerms(
            String supplierUsername,
            Integer skuId,
            SupplierSkuUpdateDTO req) {
        if (req == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thiếu thông tin cập nhật.");
        }
        validateSkuTerms(req.getBaseCost(), req.getLeadTimeDays());

        SupplierSKU sku = findOwnedSkuForUpdate(supplierUsername, skuId);
        // Chỉ cập nhật đơn giá và hạn giao, tuyệt đối không ghi đè tồn kho
        sku.setBaseCost(req.getBaseCost());
        sku.setLeadTimeDays(req.getLeadTimeDays());

        SupplierSKU saved = supplierSKURepository.save(sku);
        ProductTemplate template = productTemplateRepository.findById(saved.getTemplateId()).orElse(null);
        return toDTO(saved, template);
    }

    @Transactional
    public SupplierCatalogSkuDTO adjustSkuStock(
            String supplierUsername,
            Integer skuId,
            Integer delta) {
        if (delta == null || delta == 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lượng điều chỉnh tồn kho phải khác 0.");
        }

        SupplierSKU sku = findOwnedSkuForUpdate(supplierUsername, skuId);
        int current = sku.getAvailableStock() != null ? sku.getAvailableStock() : 0;
        long next = (long) current + delta;

        if (next < 0) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không thể giảm tồn kho xuống âm (hiện khả dụng " + current + ", điều chỉnh " + delta + ")."
            );
        }
        if (next > Integer.MAX_VALUE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tồn kho vượt quá giới hạn cho phép.");
        }

        sku.setAvailableStock((int) next);
        SupplierSKU saved = supplierSKURepository.save(sku);
        ProductTemplate template = productTemplateRepository.findById(saved.getTemplateId()).orElse(null);
        return toDTO(saved, template);
    }

    @Transactional
    public SupplierCatalogSkuDTO pauseSku(String supplierUsername, Integer skuId) {
        SupplierSKU sku = findOwnedSkuForUpdate(supplierUsername, skuId);
        sku.setAvailableStock(0);

        SupplierSKU saved = supplierSKURepository.save(sku);
        ProductTemplate template = productTemplateRepository.findById(saved.getTemplateId()).orElse(null);
        return toDTO(saved, template);
    }

    private SupplierSKU findOwnedSkuForUpdate(String supplierUsername, Integer skuId) {
        SupplierSKU sku = supplierSKURepository.findByIdForUpdate(skuId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy cấu hình SKU #" + skuId + "."
                ));

        if (supplierUsername == null || !supplierUsername.equals(sku.getSupplierUsername())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "Bạn không có quyền chỉnh sửa sản phẩm của xưởng khác."
            );
        }
        return sku;
    }

    private String resolveSupplierName(String supplierUsername, String requestedName) {
        Optional<String> existingName = supplierSKURepository.findBySupplierUsername(supplierUsername).stream()
                .map(SupplierSKU::getSupplierName)
                .map(this::trimToNull)
                .filter(name -> name != null)
                .findFirst();

        if (existingName.isPresent()) {
            return existingName.get();
        }
        String custom = trimToNull(requestedName);
        return custom != null ? custom : supplierUsername;
    }

    private void validateSkuTerms(BigDecimal baseCost, Integer leadTimeDays) {
        if (baseCost == null || baseCost.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đơn giá gia công phải lớn hơn 0.");
        }
        if (leadTimeDays == null || leadTimeDays < 1) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thời gian giao hàng phải tối thiểu 1 ngày.");
        }
    }

    private void validateInitialStock(Integer availableStock) {
        if (availableStock == null || availableStock < 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tồn kho khởi tạo phải lớn hơn hoặc bằng 0.");
        }
    }

    private String normalizeImageUrl(String raw) {
        String trimmed = trimToNull(raw);
        if (trimmed == null) {
            return null;
        }
        if (trimmed.length() > 500) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Đường dẫn ảnh không được vượt quá 500 ký tự."
            );
        }
        if (trimmed.contains("..") || trimmed.contains("\\")) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Đường dẫn ảnh không hợp lệ."
            );
        }
        String lower = trimmed.toLowerCase(Locale.ROOT);
        boolean validPrefix = trimmed.startsWith("/images/")
                || trimmed.startsWith("/uploads/")
                || lower.startsWith("http://")
                || lower.startsWith("https://");
        if (!validPrefix) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Đường dẫn ảnh chỉ chấp nhận tiền tố /images/, /uploads/, http:// hoặc https://."
            );
        }
        return trimmed;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private SupplierCatalogSkuDTO toDTO(SupplierSKU sku, ProductTemplate template) {
        SupplierCatalogSkuDTO dto = new SupplierCatalogSkuDTO();
        dto.setSkuId(sku.getSkuId());
        dto.setTemplateId(sku.getTemplateId());
        dto.setTemplateName(template != null ? template.getTemplateName() : null);
        dto.setCategory(template != null ? template.getCategory() : null);
        dto.setBaseSpecs(template != null ? template.getBaseSpecs() : null);
        dto.setImageUrl(sku.getImageUrl());
        dto.setTemplateImageUrl(template != null ? template.getImageUrl() : null);
        dto.setSupplierName(sku.getSupplierName());
        dto.setSupplierUsername(sku.getSupplierUsername());
        dto.setBaseCost(sku.getBaseCost());
        dto.setAvailableStock(sku.getAvailableStock() != null ? sku.getAvailableStock() : 0);
        dto.setInProductionStock(sku.getInProductionStock() != null ? sku.getInProductionStock() : 0);
        dto.setLeadTimeDays(sku.getLeadTimeDays());
        return dto;
    }
}