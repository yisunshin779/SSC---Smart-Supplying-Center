package com.ssc.backend.controller;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.OrderItemResponseDTO;
import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;
import com.ssc.backend.service.OrderService;
import com.ssc.backend.service.ProductService;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final OrderService orderService;
    private final ProductTemplateRepository productTemplateRepository;
    private final ProductService productService;
    private final SupplierSKURepository supplierSKURepository;

    public AdminController(
            OrderService orderService,
            ProductTemplateRepository productTemplateRepository,
            ProductService productService,
            SupplierSKURepository supplierSKURepository) {
        this.orderService = orderService;
        this.productTemplateRepository = productTemplateRepository;
        this.productService = productService;
        this.supplierSKURepository = supplierSKURepository;
    }

    // 1. Giám sát toàn bộ đơn hàng trên hệ thống (kèm danh sách Order_Items con)
    @GetMapping("/orders")
    public ResponseEntity<List<OrderResponseDTO>> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrdersForAdmin());
    }

    // 2. Hủy khẩn cấp mục hàng (PENDING hoặc IN_PRODUCTION) kèm hoàn kho
    @PutMapping("/orders/items/{itemId}/cancel")
    public ResponseEntity<OrderItemResponseDTO> cancelOrderItem(@PathVariable Integer itemId) {
        return ResponseEntity.ok(orderService.cancelItemByAdmin(itemId));
    }

    // 3. Giám sát toàn bộ năng lực & tồn kho của các xưởng
    @GetMapping("/skus")
    public ResponseEntity<List<SupplierSKU>> getAllSkus() {
        return ResponseEntity.ok(supplierSKURepository.findAll());
    }

    // 4. Tạo mới mẫu thiết bị điện tử (ProductTemplate) và xóa cache Redis
    @PostMapping("/products")
    public ResponseEntity<?> createProductTemplate(@RequestBody ProductTemplate request) {
        if (request.getTemplateName() == null || request.getTemplateName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Tên mẫu thiết bị không được để trống.");
        }
        if (request.getCategory() == null || request.getCategory().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Danh mục thiết bị không được để trống.");
        }

        ProductTemplate template = new ProductTemplate();
        template.setTemplateName(request.getTemplateName().trim());
        template.setCategory(request.getCategory().trim());
        template.setBaseSpecs(request.getBaseSpecs() != null ? request.getBaseSpecs().trim() : "");

        return ResponseEntity.ok(productService.createProduct(template));
    }

    // 5. Đăng ký thêm cấu hình xưởng gia công (SupplierSKU)
    @PostMapping("/skus")
    public ResponseEntity<?> createSupplierSku(@RequestBody SupplierSKU request) {
        if (request.getTemplateId() == null || !productTemplateRepository.existsById(request.getTemplateId())) {
            return ResponseEntity.badRequest().body("Mẫu thiết bị (Template ID) không tồn tại.");
        }
        if (request.getSupplierName() == null || request.getSupplierName().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("Tên xưởng gia công không được để trống.");
        }
        if (request.getBaseCost() == null || request.getBaseCost().compareTo(BigDecimal.ZERO) <= 0) {
            return ResponseEntity.badRequest().body("Đơn giá gia công phải lớn hơn 0.");
        }

        String normalizedUsername = (request.getSupplierUsername() != null
                && !request.getSupplierUsername().trim().isEmpty())
                        ? request.getSupplierUsername().trim()
                        : null;

        if (normalizedUsername != null && supplierSKURepository
                .findByTemplateIdAndSupplierUsername(request.getTemplateId(), normalizedUsername)
                .isPresent()) {
            return ResponseEntity.badRequest()
                    .body("Xưởng này đã đăng ký cấu hình cho mẫu thiết bị này rồi. Hãy dùng nút bổ sung tồn kho.");
        }

        SupplierSKU sku = new SupplierSKU();
        sku.setTemplateId(request.getTemplateId());
        sku.setSupplierName(request.getSupplierName().trim());
        sku.setSupplierUsername(normalizedUsername);
        sku.setBaseCost(request.getBaseCost());
        sku.setAvailableStock(request.getAvailableStock() != null ? Math.max(0, request.getAvailableStock()) : 0);
        sku.setInProductionStock(0);
        sku.setLeadTimeDays(request.getLeadTimeDays() != null ? Math.max(1, request.getLeadTimeDays()) : 7);

        return ResponseEntity.ok(supplierSKURepository.save(sku));
    }

    // 6. Nhập bổ sung tồn kho khả dụng cho xưởng (có khóa dòng chống mất cập nhật)
    @PutMapping("/skus/{skuId}/restock")
    @Transactional
    public ResponseEntity<?> restockSku(
            @PathVariable Integer skuId,
            @RequestParam Integer addStock) {
        if (addStock == null || addStock <= 0) {
            return ResponseEntity.badRequest().body("Số lượng nhập bổ sung phải lớn hơn 0.");
        }

        SupplierSKU sku = supplierSKURepository.findByIdForUpdate(skuId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Không tìm thấy cấu hình SKU #" + skuId + "."
                ));

        int currentStock = sku.getAvailableStock() != null ? sku.getAvailableStock() : 0;
        sku.setAvailableStock(currentStock + addStock);

        return ResponseEntity.ok(supplierSKURepository.save(sku));
    }
}