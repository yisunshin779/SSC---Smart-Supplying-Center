package com.ssc.backend.service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.QuoteAllocationDTO;
import com.ssc.backend.dto.QuotePreviewDTO;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Service
public class SupplierSelectionService {

    public record SkuAllocation(SupplierSKU sku, int allocatedQuantity) {}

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
        List<SkuAllocation> chosen = computeAllocations(
                candidates, quantity, maxLeadTimeDays, template.getTemplateName()
        );

        long totalEligibleStock = candidates.stream()
                .filter(s -> isEligible(s, maxLeadTimeDays))
                .mapToLong(s -> safeInt(s.getAvailableStock()))
                .sum();

        List<QuoteAllocationDTO> allocationDtos = new ArrayList<>();
        BigDecimal totalCost = BigDecimal.ZERO;
        int maxUsedLeadTime = 0;

        for (SkuAllocation alloc : chosen) {
            SupplierSKU sku = alloc.sku();
            int allocatedQty = alloc.allocatedQuantity();
            BigDecimal unitCost = sku.getBaseCost();
            BigDecimal subtotal = unitCost.multiply(BigDecimal.valueOf(allocatedQty));

            QuoteAllocationDTO item = new QuoteAllocationDTO();
            item.setSkuId(sku.getSkuId());
            item.setSupplierName(sku.getSupplierName());
            item.setAllocatedQuantity(allocatedQty);
            item.setLeadTimeDays(sku.getLeadTimeDays());
            item.setAvailableStock(safeInt(sku.getAvailableStock()));
            item.setUnitCost(unitCost);
            item.setSubtotal(subtotal);

            allocationDtos.add(item);
            totalCost = totalCost.add(subtotal);
            maxUsedLeadTime = Math.max(maxUsedLeadTime, sku.getLeadTimeDays());
        }

        BigDecimal averageUnitCost = totalCost.divide(
                BigDecimal.valueOf(quantity), 2, RoundingMode.HALF_UP
        );

        QuotePreviewDTO preview = new QuotePreviewDTO();
        preview.setTemplateId(template.getTemplateId());
        preview.setTemplateName(template.getTemplateName());
        preview.setCategory(template.getCategory());
        preview.setQuantity(quantity);
        preview.setMaxLeadTimeDays(maxLeadTimeDays);
        preview.setSplit(allocationDtos.size() > 1);
        preview.setEstimatedLeadTimeDays(maxUsedLeadTime);
        preview.setTotalAvailableStock((int) Math.min(totalEligibleStock, Integer.MAX_VALUE));
        preview.setAverageUnitCost(averageUnitCost);
        preview.setTotalCost(totalCost);
        preview.setAllocations(allocationDtos);
        return preview;
    }

    @Transactional
    public List<SkuAllocation> selectAndReserveBestSkus(
            Integer templateId,
            Integer quantity,
            Integer maxLeadTimeDays) {
        validateQuoteInput(templateId, quantity, maxLeadTimeDays);

        ProductTemplate template = findTemplate(templateId);
        // Khóa toàn bộ SKU của mẫu thiết bị theo thứ tự baseCost tăng dần
        List<SupplierSKU> candidates = supplierSKURepository.findByTemplateIdForUpdate(templateId);
        List<SkuAllocation> chosen = computeAllocations(
                candidates, quantity, maxLeadTimeDays, template.getTemplateName()
        );

        List<SupplierSKU> updatedSkus = new ArrayList<>();
        for (SkuAllocation alloc : chosen) {
            SupplierSKU sku = alloc.sku();
            int qty = alloc.allocatedQuantity();
            sku.setAvailableStock(safeInt(sku.getAvailableStock()) - qty);
            sku.setInProductionStock(safeInt(sku.getInProductionStock()) + qty);
            updatedSkus.add(sku);
        }

        // saveAllAndFlush để mục hàng kế tiếp cùng templateId trong giỏ thấy ngay tồn kho đã trừ
        supplierSKURepository.saveAllAndFlush(updatedSkus);
        return chosen;
    }

    private ProductTemplate findTemplate(Integer templateId) {
        return productTemplateRepository.findById(templateId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy mẫu thiết bị với mã #" + templateId + "."
                ));
    }

    private List<SkuAllocation> computeAllocations(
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

        List<SupplierSKU> eligible = candidates.stream()
                .filter(s -> isEligible(s, maxLeadTimeDays))
                .sorted(Comparator.comparing(SupplierSKU::getBaseCost)
                        .thenComparing(SupplierSKU::getLeadTimeDays)
                        .thenComparing(SupplierSKU::getSkuId))
                .toList();

        if (eligible.isEmpty()) {
            throw buildNoEligibleException(candidates, maxLeadTimeDays, templateName);
        }

        // 1. Ưu tiên 1 xưởng duy nhất rẻ nhất nếu đủ toàn bộ số lượng
        Optional<SupplierSKU> singleMatch = eligible.stream()
                .filter(s -> safeInt(s.getAvailableStock()) >= quantity)
                .findFirst();
        if (singleMatch.isPresent()) {
            return List.of(new SkuAllocation(singleMatch.get(), quantity));
        }

        // 2. Fallback: kiểm tra tổng tồn kho khả dụng rồi tách đơn theo đơn giá tăng dần
        long totalEligibleStock = eligible.stream()
                .mapToLong(s -> safeInt(s.getAvailableStock()))
                .sum();
        if (totalEligibleStock < quantity) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Tổng tồn kho khả dụng không đủ cho '" + templateName
                            + "' trong hạn giao " + maxLeadTimeDays + " ngày (yêu cầu " + quantity
                            + ", tổng tồn kho đáp ứng được là " + totalEligibleStock + ")."
            );
        }

        List<SkuAllocation> allocations = new ArrayList<>();
        int remaining = quantity;
        for (SupplierSKU sku : eligible) {
            if (remaining <= 0) break;
            int take = Math.min(safeInt(sku.getAvailableStock()), remaining);
            if (take > 0) {
                allocations.add(new SkuAllocation(sku, take));
                remaining -= take;
            }
        }
        return allocations;
    }

    private boolean isEligible(SupplierSKU sku, int maxLeadTimeDays) {
        return sku.getBaseCost() != null
                && sku.getLeadTimeDays() != null
                && sku.getLeadTimeDays() <= maxLeadTimeDays
                && safeInt(sku.getAvailableStock()) > 0;
    }

    private ResponseStatusException buildNoEligibleException(
            List<SupplierSKU> candidates,
            int maxLeadTimeDays,
            String templateName) {
        boolean anyValidFastEnough = candidates.stream()
                .anyMatch(s -> s.getBaseCost() != null
                        && s.getLeadTimeDays() != null
                        && s.getLeadTimeDays() <= maxLeadTimeDays);

        if (anyValidFastEnough) {
            return new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Các xưởng đáp ứng hạn giao " + maxLeadTimeDays + " ngày cho '"
                            + templateName + "' hiện đã hết tồn kho khả dụng."
            );
        }

        OptionalInt minLeadTime = candidates.stream()
                .filter(s -> s.getBaseCost() != null && s.getLeadTimeDays() != null)
                .mapToInt(SupplierSKU::getLeadTimeDays)
                .min();

        if (minLeadTime.isEmpty()) {
            return new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Mẫu thiết bị '" + templateName + "' chưa có cấu hình đơn giá hoặc hạn giao hợp lệ."
            );
        }

        return new ResponseStatusException(
                HttpStatus.CONFLICT,
                "Không có xưởng nào đáp ứng hạn giao " + maxLeadTimeDays + " ngày cho '"
                        + templateName + "' (nhanh nhất hiện tại là " + minLeadTime.getAsInt() + " ngày)."
        );
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }
}