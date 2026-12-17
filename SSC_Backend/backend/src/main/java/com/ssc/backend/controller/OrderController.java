package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.dto.OrderItemResponseDTO;
import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.dto.QuotePreviewDTO;
import com.ssc.backend.dto.QuoteRequestDTO;
import com.ssc.backend.service.OrderService;
import com.ssc.backend.service.SupplierSelectionService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;
    private final SupplierSelectionService supplierSelectionService;

    public OrderController(
            OrderService orderService,
            SupplierSelectionService supplierSelectionService) {
        this.orderService = orderService;
        this.supplierSelectionService = supplierSelectionService;
    }

    // --- Khách hàng (ROLE_CUSTOMER) ---

    @PostMapping("/preview")
    public ResponseEntity<QuotePreviewDTO> previewOrder(@RequestBody QuoteRequestDTO request) {
        QuotePreviewDTO preview = supplierSelectionService.previewBestSku(
                request.getTemplateId(), request.getQuantity(), request.getMaxLeadTimeDays()
        );
        return ResponseEntity.ok(preview);
    }

    @PostMapping
    public ResponseEntity<OrderResponseDTO> placeDirectOrder(
            Authentication auth,
            @RequestBody QuoteRequestDTO request) {
        OrderResponseDTO order = orderService.placeMultiItemOrder(auth.getName(), List.of(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(order);
    }

    @GetMapping("/my")
    public ResponseEntity<List<OrderResponseDTO>> getMyOrders(Authentication auth) {
        return ResponseEntity.ok(orderService.getCustomerOrders(auth.getName()));
    }

    @PutMapping("/items/{itemId}/cancel")
    public ResponseEntity<OrderItemResponseDTO> cancelItemByCustomer(
            Authentication auth,
            @PathVariable Integer itemId) {
        return ResponseEntity.ok(orderService.cancelItemByCustomer(auth.getName(), itemId));
    }

    // --- Nhà cung ứng (ROLE_SUPPLIER) ---

    @GetMapping("/supplier")
    public ResponseEntity<List<OrderItemResponseDTO>> getSupplierItems(Authentication auth) {
        return ResponseEntity.ok(orderService.getSupplierOrderItems(auth.getName()));
    }

    @PutMapping("/supplier/items/{itemId}/start")
    public ResponseEntity<OrderItemResponseDTO> startItem(
            Authentication auth,
            @PathVariable Integer itemId) {
        return ResponseEntity.ok(orderService.startItemBySupplier(auth.getName(), itemId));
    }

    @PutMapping("/supplier/items/{itemId}/complete")
    public ResponseEntity<OrderItemResponseDTO> completeItem(
            Authentication auth,
            @PathVariable Integer itemId) {
        return ResponseEntity.ok(orderService.completeItemBySupplier(auth.getName(), itemId));
    }

    @PutMapping("/supplier/items/{itemId}/reject")
    public ResponseEntity<OrderItemResponseDTO> rejectItem(
            Authentication auth,
            @PathVariable Integer itemId) {
        return ResponseEntity.ok(orderService.rejectItemBySupplier(auth.getName(), itemId));
    }
}