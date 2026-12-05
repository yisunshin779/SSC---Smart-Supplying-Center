package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.service.OrderService;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orderService;

    public OrderController(OrderService orderService) {
        this.orderService = orderService;
    }

    @PostMapping("/place")
    public ResponseEntity<?> placeOrder(
            Authentication authentication,
            @RequestParam Integer templateId,
            @RequestParam Integer quantity,
            @RequestParam Integer maxLeadTime) {
        try {
            String username = authentication.getName();
            return ResponseEntity.ok(
                orderService.placeOrder(username, templateId, quantity, maxLeadTime)
            );
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @GetMapping("/my-orders")
    public ResponseEntity<List<OrderResponseDTO>> getMyOrders(Authentication authentication) {
        List<OrderResponseDTO> orders = orderService.getOrdersByCustomerUsername(authentication.getName());
        return ResponseEntity.ok(orders);
    }

    @GetMapping("/supplier")
    public ResponseEntity<List<OrderResponseDTO>> getSupplierOrders(Authentication authentication) {
        List<OrderResponseDTO> orders = orderService.getOrdersBySupplierUsername(authentication.getName());
        return ResponseEntity.ok(orders);
    }

    @PutMapping("/{orderId}/complete")
    public ResponseEntity<?> completeOrder(
            Authentication authentication,
            @PathVariable Integer orderId) {
        try {
            OrderResponseDTO updated = orderService.completeOrder(authentication.getName(), orderId);
            return ResponseEntity.ok(updated);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}