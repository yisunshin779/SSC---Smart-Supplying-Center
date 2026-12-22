package com.ssc.backend.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.ssc.backend.dto.SupplierCatalogSkuDTO;
import com.ssc.backend.dto.SupplierProductCreateDTO;
import com.ssc.backend.dto.SupplierSkuCreateDTO;
import com.ssc.backend.dto.SupplierSkuUpdateDTO;
import com.ssc.backend.service.ImageStorageService;
import com.ssc.backend.service.SupplierCatalogService;

@RestController
@RequestMapping("/api/supplier/catalog")
public class SupplierCatalogController {

    private final SupplierCatalogService supplierCatalogService;
    private final ImageStorageService imageStorageService;

    public SupplierCatalogController(
            SupplierCatalogService supplierCatalogService,
            ImageStorageService imageStorageService) {
        this.supplierCatalogService = supplierCatalogService;
        this.imageStorageService = imageStorageService;
    }

    // 1. Xem toàn bộ SKU của xưởng đang đăng nhập
    @GetMapping("/skus")
    public ResponseEntity<List<SupplierCatalogSkuDTO>> getMySkus(Authentication auth) {
        return ResponseEntity.ok(supplierCatalogService.getMySkus(auth.getName()));
    }

    // 2. Đăng ký cung ứng một mẫu thiết bị đã có trên sàn
    @PostMapping("/skus")
    public ResponseEntity<SupplierCatalogSkuDTO> registerExistingTemplate(
            Authentication auth,
            @RequestBody SupplierSkuCreateDTO request) {
        SupplierCatalogSkuDTO created = supplierCatalogService.registerSkuForExistingTemplate(
                auth.getName(), request
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // 3. Tự đăng mẫu thiết bị mới + tạo luôn SKU khởi tạo (tự xóa cache Redis)
    @PostMapping("/products")
    public ResponseEntity<SupplierCatalogSkuDTO> createProductAndSku(
            Authentication auth,
            @RequestBody SupplierProductCreateDTO request) {
        SupplierCatalogSkuDTO created = supplierCatalogService.createProductAndRegisterSku(
                auth.getName(), request
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    // 4. Cập nhật đơn giá và thời gian giao hàng (không chạm tồn kho)
    @PutMapping("/skus/{skuId}")
    public ResponseEntity<SupplierCatalogSkuDTO> updateSkuTerms(
            Authentication auth,
            @PathVariable Integer skuId,
            @RequestBody SupplierSkuUpdateDTO request) {
        return ResponseEntity.ok(supplierCatalogService.updateSkuTerms(auth.getName(), skuId, request));
    }

    // 5. Điều chỉnh tồn kho theo độ lệch tương đối (+ nhập thêm / - giảm bớt) dưới khóa ghi
    @PutMapping("/skus/{skuId}/stock")
    public ResponseEntity<SupplierCatalogSkuDTO> adjustSkuStock(
            Authentication auth,
            @PathVariable Integer skuId,
            @RequestParam Integer delta) {
        return ResponseEntity.ok(supplierCatalogService.adjustSkuStock(auth.getName(), skuId, delta));
    }

    // 6. Tạm ngừng cung ứng (đưa tồn kho khả dụng về 0, giữ nguyên hàng đang gia công)
    @PutMapping("/skus/{skuId}/pause")
    public ResponseEntity<SupplierCatalogSkuDTO> pauseSku(
            Authentication auth,
            @PathVariable Integer skuId) {
        return ResponseEntity.ok(supplierCatalogService.pauseSku(auth.getName(), skuId));
    }

    // 7. Upload ảnh mẫu thiết bị (trả về { "imageUrl": "/uploads/products/<uuid>.<ext>" })
    @PostMapping(value = "/images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, String>> uploadProductImage(
            @RequestParam("file") MultipartFile file) {
        String imageUrl = imageStorageService.storeProductImage(file);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("imageUrl", imageUrl));
    }

    // 8. Thêm hoặc thay thế ảnh riêng cho SKU đã có của xưởng
    @PutMapping("/skus/{skuId}/image")
    public ResponseEntity<SupplierCatalogSkuDTO> updateSkuImage(
            Authentication auth,
            @PathVariable Integer skuId,
            @RequestBody Map<String, String> body) {
        String imageUrl = body != null ? body.get("imageUrl") : null;
        return ResponseEntity.ok(supplierCatalogService.updateSkuImage(auth.getName(), skuId, imageUrl));
    }

    // 9. Xóa ảnh riêng của SKU (trả về null; nếu là xưởng duy nhất thì đồng bộ xóa ảnh mẫu chung)
    @DeleteMapping("/skus/{skuId}/image")
    public ResponseEntity<SupplierCatalogSkuDTO> deleteSkuImage(
            Authentication auth,
            @PathVariable Integer skuId) {
        return ResponseEntity.ok(supplierCatalogService.updateSkuImage(auth.getName(), skuId, null));
    }
}