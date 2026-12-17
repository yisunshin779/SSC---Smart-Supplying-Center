package com.ssc.backend.service;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.QuotePreviewDTO;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Service
public class SupplierSelectionService {

    private final ProductTemplateRepository productTemplateRepository;
    private final SupplierSKURepository supplierSKURepository;

    public SupplierSelectionService(
            ProductTemplateRepository productTemplateRepository,
            SupplierSKURepository supplierSKURepository) {
        this.productTemplateRepository = productTemplateRepository;
        this.supplierSKURepository = supplierSKURepository;
    }

    public void validateQuoteInput(Integer templateId, Integer quantity, Integer maxLeadTimeDays) {
        if (templateId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn mẫu thiết bị.");
        }
        if (quantity == null || quantity <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Số lượng đặt hàng phải lớn hơn 0.");
        }
        if (maxLeadTimeDays == null || maxLeadTimeDays <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giới hạn ngày giao hàng phải lớn hơn 0.");
        }
    }

    @Transactional(readOnly = true)
    public QuotePreviewDTO previewBestSku(Integer templateId, Integer quantity, Integer maxLeadTimeDays) {
        validateQuoteInput(templateId, quantity, maxLeadTimeDays);

        ProductTemplate template = findTemplate(templateId);
        List<SupplierSKU> candidates = supplierSKURepository.findByTemplateIdOrderByBaseCostAsc(templateId);
        SupplierSKU best = pickBestSku(candidates, quantity, maxLeadTimeDays, template.getTemplateName());

        BigDecimal unitCost = best.getBaseCost();
        BigDecimal totalCost = unitCost.multiply(BigDecimal.valueOf(quantity));

        QuotePreviewDTO preview = new QuotePreviewDTO();
        preview.setTemplateId(template.getTemplateId());
        preview.setTemplateName(template.getTemplateName());
        preview.setCategory(template.getCategory());
        preview.setSkuId(best.getSkuId());
        preview.setSupplierName(best.getSupplierName());
        preview.setQuantity(quantity);
        preview.setMaxLeadTimeDays(maxLeadTimeDays);
        preview.setLeadTimeDays(best.getLeadTimeDays());
        preview.setAvailableStock(safeInt(best.getAvailableStock()));
        preview.setUnitCost(unitCost);
        preview.setTotalCost(totalCost);
        return preview;
    }

    @Transactional
    public SupplierSKU selectAndReserveBestSku(Integer templateId, Integer quantity, Integer maxLeadTimeDays) {
        validateQuoteInput(templateId, quantity, maxLeadTimeDays);

        ProductTemplate template = findTemplate(templateId);
        List<SupplierSKU> candidates = supplierSKURepository.findByTemplateIdForUpdate(templateId);
        SupplierSKU best = pickBestSku(candidates, quantity, maxLeadTimeDays, template.getTemplateName());

        int available = safeInt(best.getAvailableStock());
        int inProduction = safeInt(best.getInProductionStock());

        best.setAvailableStock(available - quantity);
        best.setInProductionStock(inProduction + quantity);
        // saveAndFlush để mục tiếp theo cùng templateId trong giỏ thấy ngay tồn kho đã trừ
        return supplierSKURepository.saveAndFlush(best);
    }

    private ProductTemplate findTemplate(Integer templateId) {
        return productTemplateRepository.findById(templateId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy mẫu thiết bị với mã #" + templateId + "."
                ));
    }

    private SupplierSKU pickBestSku(
            List<SupplierSKU> candidates,
            int quantity,
            int maxLeadTimeDays,
            String templateName) {
        if (candidates.isEmpty()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Mẫu thiết bị '" + templateName + "' hiện chưa có xưởng nào đăng ký năng lực sản xuất."
            );
        }

        return candidates.stream()
                .filter(s -> s.getBaseCost() != null && s.getLeadTimeDays() != null)
                .filter(s -> safeInt(s.getAvailableStock()) >= quantity)
                .filter(s -> s.getLeadTimeDays() <= maxLeadTimeDays)
                .min(Comparator.comparing(SupplierSKU::getBaseCost)
                        .thenComparing(SupplierSKU::getLeadTimeDays)
                        .thenComparing(SupplierSKU::getSkuId))
                .orElseThrow(() -> buildNoMatchException(candidates, quantity, maxLeadTimeDays, templateName));
    }

    private ResponseStatusException buildNoMatchException(
            List<SupplierSKU> candidates,
            int quantity,
            int maxLeadTimeDays,
            String templateName) {
        boolean anyEnoughStock = candidates.stream()
                .anyMatch(s -> safeInt(s.getAvailableStock()) >= quantity);
        boolean anyFastEnough = candidates.stream()
                .anyMatch(s -> s.getLeadTimeDays() != null && s.getLeadTimeDays() <= maxLeadTimeDays);

        if (!anyEnoughStock) {
            int maxStock = candidates.stream()
                    .mapToInt(s -> safeInt(s.getAvailableStock()))
                    .max()
                    .orElse(0);
            return new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không đủ tồn kho cho '" + templateName + "' (yêu cầu " + quantity
                            + ", tồn kho khả dụng cao nhất tại một xưởng là " + maxStock + ")."
            );
        }

        if (!anyFastEnough) {
            int minLeadTime = candidates.stream()
                    .filter(s -> s.getLeadTimeDays() != null)
                    .mapToInt(SupplierSKU::getLeadTimeDays)
                    .min()
                    .orElse(0);
            return new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Không có xưởng nào đáp ứng hạn giao " + maxLeadTimeDays + " ngày cho '"
                            + templateName + "' (nhanh nhất hiện tại là " + minLeadTime + " ngày)."
            );
        }

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Không có xưởng nào đáp ứng đồng thời số lượng " + quantity
                        + " và hạn giao " + maxLeadTimeDays + " ngày cho '" + templateName + "'."
        );
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }
}