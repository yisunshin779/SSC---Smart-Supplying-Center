package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.CartItemDTO;
import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.dto.QuoteRequestDTO;
import com.ssc.backend.service.CartService;
import com.ssc.backend.service.OrderService;

@RestController
@RequestMapping("/api/cart")
public class CartController {

    private final CartService cartService;
    private final OrderService orderService;

    public CartController(CartService cartService, OrderService orderService) {
        this.cartService = cartService;
        this.orderService = orderService;
    }

    @GetMapping
    public ResponseEntity<List<CartItemDTO>> getCart(Authentication auth) {
        return ResponseEntity.ok(cartService.getCart(auth.getName()));
    }

    @PostMapping("/items")
    public ResponseEntity<CartItemDTO> addItem(
            Authentication auth,
            @RequestBody QuoteRequestDTO request) {
        return ResponseEntity.ok(cartService.addItem(auth.getName(), request));
    }

    @DeleteMapping("/items/{itemKey}")
    public ResponseEntity<Void> removeItem(
            Authentication auth,
            @PathVariable String itemKey) {
        cartService.removeItem(auth.getName(), itemKey);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping
    public ResponseEntity<Void> clearCart(Authentication auth) {
        cartService.clearCart(auth.getName());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/checkout")
    public ResponseEntity<OrderResponseDTO> checkout(Authentication auth) {
        String username = auth.getName();
        List<CartItemDTO> cartItems = cartService.getCart(username);
        if (cartItems.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Giỏ hàng đang trống.");
        }

        List<QuoteRequestDTO> requests = cartItems.stream()
                .map(item -> {
                    QuoteRequestDTO req = new QuoteRequestDTO();
                    req.setTemplateId(item.getTemplateId());
                    req.setQuantity(item.getQuantity());
                    req.setMaxLeadTimeDays(item.getMaxLeadTimeDays());
                    return req;
                })
                .toList();

        // Định tuyến lại và khóa dòng tồn kho thật trong SQL Server trước khi xóa Redis
        OrderResponseDTO order = orderService.placeMultiItemOrder(username, requests);
        cartService.clearCart(username);

        return ResponseEntity.status(HttpStatus.CREATED).body(order);
    }
}