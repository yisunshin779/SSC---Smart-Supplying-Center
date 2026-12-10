package com.ssc.backend.service;

import java.math.BigDecimal;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.entity.Account;
import com.ssc.backend.entity.Order;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.repository.OrderRepository;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Service
public class OrderService {

    private final OrderRepository orderRepository;
    private final AccountRepository accountRepository;
    private final SupplierSKURepository supplierSKURepository;
    private final ProductTemplateRepository productTemplateRepository;
    private final SupplierSelectionService supplierSelectionService;

    public OrderService(
            OrderRepository orderRepository,
            AccountRepository accountRepository,
            SupplierSKURepository supplierSKURepository,
            ProductTemplateRepository productTemplateRepository,
            SupplierSelectionService supplierSelectionService) {
        this.orderRepository = orderRepository;
        this.accountRepository = accountRepository;
        this.supplierSKURepository = supplierSKURepository;
        this.productTemplateRepository = productTemplateRepository;
        this.supplierSelectionService = supplierSelectionService;
    }

    @Transactional
    public Order placeOrder(String username, Integer templateId, int quantity, int maxLeadTime) {
        Account customer = accountRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản khách hàng."));

        SupplierSKU optimalSku = supplierSelectionService.findOptimalSupplierEntity(
                templateId, quantity, maxLeadTime);

        optimalSku.setAvailableStock(optimalSku.getAvailableStock() - quantity);
        int currentInProd = optimalSku.getInProductionStock() != null ? optimalSku.getInProductionStock() : 0;
        optimalSku.setInProductionStock(currentInProd + quantity);
        supplierSKURepository.save(optimalSku);

        Order order = new Order();
        order.setCustomerId(customer.getId());
        order.setSkuId(optimalSku.getSkuId());
        order.setQuantity(quantity);
        order.setTotalCost(optimalSku.getBaseCost().multiply(BigDecimal.valueOf(quantity)));
        order.setStatus("IN_PRODUCTION");

        return orderRepository.save(order);
    }

    public List<OrderResponseDTO> getOrdersByCustomerUsername(String username) {
        Account customer = accountRepository.findByUsername(username)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy tài khoản khách hàng."));

        List<Order> orders = orderRepository.findByCustomerId(customer.getId());
        if (orders.isEmpty()) {
            return Collections.emptyList();
        }

        // 1. Truy vấn hàng loạt các SupplierSKU liên quan
        Set<Integer> skuIds = orders.stream()
                .map(Order::getSkuId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Integer, SupplierSKU> skuMap = supplierSKURepository.findAllById(skuIds).stream()
                .collect(Collectors.toMap(SupplierSKU::getSkuId, Function.identity()));

        // 2. Truy vấn hàng loạt các ProductTemplate tương ứng
        Set<Integer> templateIds = skuMap.values().stream()
                .map(SupplierSKU::getTemplateId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Integer, ProductTemplate> templateMap = productTemplateRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(ProductTemplate::getTemplateId, Function.identity()));

        // 3. Ghép thành danh sách OrderResponseDTO (sắp xếp đơn mới nhất lên đầu)
        return orders.stream()
                .sorted((a, b) -> Integer.compare(b.getOrderId(), a.getOrderId()))
                .map(order -> {
                    SupplierSKU sku = skuMap.get(order.getSkuId());
                    ProductTemplate template = (sku != null) ? templateMap.get(sku.getTemplateId()) : null;

                    String templateName = (template != null) ? template.getTemplateName() : "Thiết bị #" + order.getSkuId();
                    String category = (template != null) ? template.getCategory() : "Chưa phân loại";
                    String supplierName = (sku != null) ? sku.getSupplierName() : "Xưởng không xác định";
                    Integer leadTimeDays = (sku != null) ? sku.getLeadTimeDays() : null;

                    return new OrderResponseDTO(
                            order.getOrderId(),
                            order.getSkuId(),
                            templateName,
                            category,
                            supplierName,
                            leadTimeDays,
                            order.getQuantity(),
                            order.getTotalCost(),
                            order.getStatus()
                    );
                })
                .collect(Collectors.toList());
    }

    public List<OrderResponseDTO> getOrdersBySupplierUsername(String supplierUsername) {
        List<SupplierSKU> supplierSkus = supplierSKURepository.findBySupplierUsername(supplierUsername);
        if (supplierSkus.isEmpty()) {
            return Collections.emptyList();
        }

        Map<Integer, SupplierSKU> skuMap = supplierSkus.stream()
                .collect(Collectors.toMap(SupplierSKU::getSkuId, Function.identity()));

        List<Order> orders = orderRepository.findBySkuIdIn(skuMap.keySet());
        if (orders.isEmpty()) {
            return Collections.emptyList();
        }

        Set<Integer> templateIds = supplierSkus.stream()
                .map(SupplierSKU::getTemplateId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Integer, ProductTemplate> templateMap = productTemplateRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(ProductTemplate::getTemplateId, Function.identity()));

        return orders.stream()
                .sorted((a, b) -> Integer.compare(b.getOrderId(), a.getOrderId()))
                .map(order -> {
                    SupplierSKU sku = skuMap.get(order.getSkuId());
                    ProductTemplate template = (sku != null) ? templateMap.get(sku.getTemplateId()) : null;

                    return new OrderResponseDTO(
                            order.getOrderId(),
                            order.getSkuId(),
                            template != null ? template.getTemplateName() : "Thiết bị #" + order.getSkuId(),
                            template != null ? template.getCategory() : "Chưa phân loại",
                            sku != null ? sku.getSupplierName() : "Xưởng của tôi",
                            sku != null ? sku.getLeadTimeDays() : null,
                            order.getQuantity(),
                            order.getTotalCost(),
                            order.getStatus()
                    );
                })
                .collect(Collectors.toList());
    }

    @Transactional
    public OrderResponseDTO completeOrder(String supplierUsername, Integer orderId) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy đơn hàng #" + orderId));

        SupplierSKU sku = supplierSKURepository.findById(order.getSkuId())
                .orElseThrow(() -> new RuntimeException("Không tìm thấy cấu hình SKU của đơn hàng."));

        // Chặn xưởng này thao tác nhầm đơn hàng của xưởng khác
        if (sku.getSupplierUsername() == null || !sku.getSupplierUsername().equals(supplierUsername)) {
            throw new RuntimeException("Bạn không có quyền cập nhật đơn hàng của xưởng khác.");
        }

        if ("COMPLETED".equalsIgnoreCase(order.getStatus())) {
            throw new RuntimeException("Đơn hàng #" + orderId + " đã hoàn tất sản xuất trước đó.");
        }

        // Cập nhật trạng thái đơn và giải phóng hàng đang sản xuất (inProductionStock)
        order.setStatus("COMPLETED");
        orderRepository.save(order);

        int currentInProd = sku.getInProductionStock() != null ? sku.getInProductionStock() : 0;
        sku.setInProductionStock(Math.max(0, currentInProd - order.getQuantity()));
        supplierSKURepository.save(sku);

        ProductTemplate template = productTemplateRepository.findById(sku.getTemplateId()).orElse(null);

        return new OrderResponseDTO(
                order.getOrderId(),
                order.getSkuId(),
                template != null ? template.getTemplateName() : "Thiết bị #" + order.getSkuId(),
                template != null ? template.getCategory() : "Chưa phân loại",
                sku.getSupplierName(),
                sku.getLeadTimeDays(),
                order.getQuantity(),
                order.getTotalCost(),
                order.getStatus()
        );
    }

    public List<OrderResponseDTO> getAllOrders() {
        List<Order> orders = orderRepository.findAll();
        if (orders.isEmpty()) {
            return Collections.emptyList();
        }

        Set<Integer> skuIds = orders.stream()
                .map(Order::getSkuId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Integer, SupplierSKU> skuMap = supplierSKURepository.findAllById(skuIds).stream()
                .collect(Collectors.toMap(SupplierSKU::getSkuId, Function.identity()));

        Set<Integer> templateIds = skuMap.values().stream()
                .map(SupplierSKU::getTemplateId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());

        Map<Integer, ProductTemplate> templateMap = productTemplateRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(ProductTemplate::getTemplateId, Function.identity()));

        return orders.stream()
                .sorted((a, b) -> Integer.compare(b.getOrderId(), a.getOrderId()))
                .map(order -> {
                    SupplierSKU sku = skuMap.get(order.getSkuId());
                    ProductTemplate template = (sku != null) ? templateMap.get(sku.getTemplateId()) : null;

                    return new OrderResponseDTO(
                            order.getOrderId(),
                            order.getSkuId(),
                            template != null ? template.getTemplateName() : "Thiết bị #" + order.getSkuId(),
                            template != null ? template.getCategory() : "Chưa phân loại",
                            sku != null ? sku.getSupplierName() : "Xưởng không xác định",
                            sku != null ? sku.getLeadTimeDays() : null,
                            order.getQuantity(),
                            order.getTotalCost(),
                            order.getStatus()
                    );
                })
                .collect(Collectors.toList());
    }
}