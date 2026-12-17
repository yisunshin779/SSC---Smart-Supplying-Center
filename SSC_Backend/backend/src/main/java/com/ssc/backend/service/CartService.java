package com.ssc.backend.service;

import java.time.Duration;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssc.backend.dto.CartItemDTO;
import com.ssc.backend.dto.QuotePreviewDTO;
import com.ssc.backend.dto.QuoteRequestDTO;

@Service
public class CartService {

    private static final String CART_PREFIX = "ssc:cart:";
    private static final Duration CART_TTL = Duration.ofHours(24);

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final SupplierSelectionService supplierSelectionService;

    public CartService(
            StringRedisTemplate redisTemplate,
            ObjectMapper objectMapper,
            SupplierSelectionService supplierSelectionService) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.supplierSelectionService = supplierSelectionService;
    }

    public List<CartItemDTO> getCart(String username) {
        Map<Object, Object> entries = redisTemplate.opsForHash().entries(CART_PREFIX + username);
        return entries.values().stream()
                .map(v -> deserialize(v.toString()))
                .sorted(Comparator.comparing(CartItemDTO::getTemplateId)
                        .thenComparing(CartItemDTO::getMaxLeadTimeDays))
                .toList();
    }

    public CartItemDTO addItem(String username, QuoteRequestDTO req) {
        // Kiểm tra trước để tránh NullPointerException hoặc cộng dồn số âm
        supplierSelectionService.validateQuoteInput(
                req.getTemplateId(), req.getQuantity(), req.getMaxLeadTimeDays()
        );

        String key = CART_PREFIX + username;
        String field = req.getTemplateId() + ":" + req.getMaxLeadTimeDays();

        int newQty = req.getQuantity();
        Object existing = redisTemplate.opsForHash().get(key, field);
        if (existing != null) {
            newQty += deserialize(existing.toString()).getQuantity();
        }

        // Preview chỉ đọc với tổng số lượng sau cộng dồn để báo lỗi sớm nếu vượt tồn kho
        QuotePreviewDTO preview = supplierSelectionService.previewBestSku(
                req.getTemplateId(), newQty, req.getMaxLeadTimeDays()
        );

        CartItemDTO item = CartItemDTO.fromPreview(field, newQty, req.getMaxLeadTimeDays(), preview);
        redisTemplate.opsForHash().put(key, field, serialize(item));
        redisTemplate.expire(key, CART_TTL);
        return item;
    }

    public void removeItem(String username, String itemKey) {
        redisTemplate.opsForHash().delete(CART_PREFIX + username, itemKey);
    }

    public void clearCart(String username) {
        redisTemplate.delete(CART_PREFIX + username);
    }

    private String serialize(CartItemDTO dto) {
        try {
            return objectMapper.writeValueAsString(dto);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Lỗi mã hóa giỏ hàng.", e);
        }
    }

    private CartItemDTO deserialize(String json) {
        try {
            return objectMapper.readValue(json, CartItemDTO.class);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Lỗi đọc dữ liệu giỏ hàng.", e);
        }
    }
}