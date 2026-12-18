package com.ssc.backend.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.ssc.backend.dto.OrderItemResponseDTO;
import com.ssc.backend.dto.OrderResponseDTO;
import com.ssc.backend.dto.QuoteRequestDTO;
import com.ssc.backend.entity.Account;
import com.ssc.backend.entity.Order;
import com.ssc.backend.entity.OrderItem;
import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.repository.OrderItemRepository;
import com.ssc.backend.repository.OrderRepository;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.repository.SupplierSKURepository;

@Service
public class OrderService {

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_IN_PRODUCTION = "IN_PRODUCTION";
    public static final String STATUS_COMPLETED = "COMPLETED";
    public static final String STATUS_CANCELLED = "CANCELLED";

    private final OrderRepository orderRepository;
    private final OrderItemRepository orderItemRepository;
    private final SupplierSKURepository supplierSKURepository;
    private final ProductTemplateRepository productTemplateRepository;
    private final AccountRepository accountRepository;
    private final SupplierSelectionService supplierSelectionService;

    public OrderService(
            OrderRepository orderRepository,
            OrderItemRepository orderItemRepository,
            SupplierSKURepository supplierSKURepository,
            ProductTemplateRepository productTemplateRepository,
            AccountRepository accountRepository,
            SupplierSelectionService supplierSelectionService) {
        this.orderRepository = orderRepository;
        this.orderItemRepository = orderItemRepository;
        this.supplierSKURepository = supplierSKURepository;
        this.productTemplateRepository = productTemplateRepository;
        this.accountRepository = accountRepository;
        this.supplierSelectionService = supplierSelectionService;
    }

    // --- 1. ĐẶT ĐƠN (1 HOẶC NHIỀU MỤC HÀNG) ---

    @Transactional
    public OrderResponseDTO placeMultiItemOrder(String customerUsername, List<QuoteRequestDTO> requests) {
        if (requests == null || requests.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Danh sách đặt hàng đang trống.");
        }

        Account customer = findAccountByUsername(customerUsername);

        for (QuoteRequestDTO req : requests) {
            supplierSelectionService.validateQuoteInput(
                    req.getTemplateId(), req.getQuantity(), req.getMaxLeadTimeDays()
            );
        }

        // Sắp xếp cố định theo templateId để tránh deadlock khi 2 giỏ đặt ngược thứ tự
        List<QuoteRequestDTO> sortedRequests = requests.stream()
                .sorted(Comparator.comparing(QuoteRequestDTO::getTemplateId)
                        .thenComparing(QuoteRequestDTO::getMaxLeadTimeDays))
                .toList();

        Order order = new Order();
        order.setCustomerId(customer.getId());
        order.setTotalCost(BigDecimal.ZERO);
        order.setStatus(STATUS_PENDING);
        order = orderRepository.save(order);

        List<OrderItem> itemsToSave = new ArrayList<>();
        BigDecimal totalCost = BigDecimal.ZERO;

        for (QuoteRequestDTO req : sortedRequests) {
            List<SupplierSelectionService.SkuAllocation> allocations =
                    supplierSelectionService.selectAndReserveBestSkus(
                        req.getTemplateId(), req.getQuantity(), req.getMaxLeadTimeDays()
                );

            for (SupplierSelectionService.SkuAllocation alloc : allocations) {
                SupplierSKU selectedSku = alloc.sku();
                int allocatedQty = alloc.allocatedQuantity();
                BigDecimal unitCost = selectedSku.getBaseCost();
                BigDecimal subtotal = unitCost.multiply(BigDecimal.valueOf(allocatedQty));

                OrderItem item = new OrderItem();
                item.setOrderId(order.getOrderId());
                item.setSkuId(selectedSku.getSkuId());
                item.setTemplateId(req.getTemplateId());
                item.setQuantity(allocatedQty);
                item.setMaxLeadTimeDays(req.getMaxLeadTimeDays());
                item.setUnitCost(unitCost);
                item.setSubtotal(subtotal);
                item.setItemStatus(STATUS_PENDING);

                itemsToSave.add(item);
                totalCost = totalCost.add(subtotal);
            }
        }

        List<OrderItem> savedItems = orderItemRepository.saveAllAndFlush(itemsToSave);
        order.setTotalCost(totalCost);
        order = orderRepository.save(order);

        return buildOrderResponses(
                List.of(order),
                Map.of(customer.getId(), customer.getUsername()),
                Map.of(order.getOrderId(), savedItems)
        ).get(0);
    }

    // --- 2. TRUY VẤN CHO 3 VAI TRÒ ---

    @Transactional(readOnly = true)
    public List<OrderResponseDTO> getCustomerOrders(String customerUsername) {
        Account customer = findAccountByUsername(customerUsername);
        List<Order> orders = orderRepository.findByCustomerIdOrderByCreatedAtDesc(customer.getId());
        if (orders.isEmpty()) {
            return List.of();
        }

        Map<Integer, List<OrderItem>> itemsByOrder = loadItemsGroupedByOrder(orders);
        return buildOrderResponses(
                orders,
                Map.of(customer.getId(), customer.getUsername()),
                itemsByOrder
        );
    }

    @Transactional(readOnly = true)
    public List<OrderResponseDTO> getAllOrdersForAdmin() {
        List<Order> orders = orderRepository.findAllByOrderByCreatedAtDesc();
        if (orders.isEmpty()) {
            return List.of();
        }

        Set<Integer> customerIds = orders.stream()
                .map(Order::getCustomerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Integer, String> customerMap = loadAccountUsernames(customerIds);
        Map<Integer, List<OrderItem>> itemsByOrder = loadItemsGroupedByOrder(orders);

        return buildOrderResponses(orders, customerMap, itemsByOrder);
    }

    @Transactional(readOnly = true)
    public List<OrderItemResponseDTO> getSupplierOrderItems(String supplierUsername) {
        List<SupplierSKU> skus = supplierSKURepository.findBySupplierUsername(supplierUsername);
        if (skus.isEmpty()) {
            return List.of();
        }

        Map<Integer, SupplierSKU> skuMap = skus.stream()
                .collect(Collectors.toMap(SupplierSKU::getSkuId, Function.identity()));
        List<OrderItem> items = orderItemRepository.findBySkuIdInOrderByItemIdDesc(skuMap.keySet());
        if (items.isEmpty()) {
            return List.of();
        }

        Set<Integer> orderIds = items.stream().map(OrderItem::getOrderId).collect(Collectors.toSet());
        Map<Integer, Order> orderMap = orderRepository.findAllById(orderIds).stream()
                .collect(Collectors.toMap(Order::getOrderId, Function.identity()));

        Set<Integer> customerIds = orderMap.values().stream()
                .map(Order::getCustomerId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Integer, String> customerMap = loadAccountUsernames(customerIds);

        Set<Integer> templateIds = items.stream().map(OrderItem::getTemplateId).collect(Collectors.toSet());
        Map<Integer, ProductTemplate> templateMap = loadTemplates(templateIds);

        return items.stream()
                .map(item -> {
                    Order order = orderMap.get(item.getOrderId());
                    String customerUsername = order != null ? customerMap.get(order.getCustomerId()) : null;
                    return toItemDTO(item, order, customerUsername, templateMap.get(item.getTemplateId()), skuMap.get(item.getSkuId()));
                })
                .toList();
    }

    // --- 3. CHUYỂN TRẠNG THÁI VÒNG ĐỜI & HOÀN KHO ---

    @Transactional
    public OrderItemResponseDTO cancelItemByCustomer(String customerUsername, Integer itemId) {
        OrderItem item = findItemForUpdate(itemId);
        Order order = findOrderForUpdate(item.getOrderId());
        Account customer = findAccountByUsername(customerUsername);

        if (!Objects.equals(order.getCustomerId(), customer.getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền hủy mục hàng của tài khoản khác.");
        }
        if (!STATUS_PENDING.equals(item.getItemStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chỉ có thể hủy mục hàng khi đang ở trạng thái PENDING.");
        }

        SupplierSKU sku = findSkuForUpdate(item.getSkuId());
        Order updatedOrder = refundSkuAndCancelItem(item, order, sku);
        ProductTemplate template = productTemplateRepository.findById(item.getTemplateId()).orElse(null);

        return toItemDTO(item, updatedOrder, customer.getUsername(), template, sku);
    }

    @Transactional
    public OrderItemResponseDTO startItemBySupplier(String supplierUsername, Integer itemId) {
        OrderItem item = findItemForUpdate(itemId);
        Order order = findOrderForUpdate(item.getOrderId());
        SupplierSKU sku = supplierSKURepository.findById(item.getSkuId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cấu hình xưởng #" + item.getSkuId()));

        verifySupplierOwnership(supplierUsername, sku);
        if (!STATUS_PENDING.equals(item.getItemStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chỉ có thể nhận gia công mục hàng ở trạng thái PENDING.");
        }

        item.setItemStatus(STATUS_IN_PRODUCTION);
        OrderItem savedItem = orderItemRepository.saveAndFlush(item);
 
        Order updatedOrder = syncParentOrder(order);
        return buildSingleItemResponse(savedItem, updatedOrder, sku);
    }

    @Transactional
    public OrderItemResponseDTO completeItemBySupplier(String supplierUsername, Integer itemId) {
        OrderItem item = findItemForUpdate(itemId);
        Order order = findOrderForUpdate(item.getOrderId());
        SupplierSKU sku = findSkuForUpdate(item.getSkuId());

        verifySupplierOwnership(supplierUsername, sku);
        if (!STATUS_IN_PRODUCTION.equals(item.getItemStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Chỉ có thể hoàn tất mục hàng đang ở trạng thái IN_PRODUCTION.");
        }

        int inProduction = safeInt(sku.getInProductionStock());
        if (inProduction < item.getQuantity()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Số lượng đang sản xuất không đủ để hoàn tất (còn " + inProduction + ", cần " + item.getQuantity() + ")."
            );
        }

        sku.setInProductionStock(inProduction - item.getQuantity());
        supplierSKURepository.save(sku);

        item.setItemStatus(STATUS_COMPLETED);
        item = orderItemRepository.saveAndFlush(item);

        Order updatedOrder = syncParentOrder(order);
        return buildSingleItemResponse(item, updatedOrder, sku);
    }

    @Transactional
    public OrderItemResponseDTO rejectItemBySupplier(String supplierUsername, Integer itemId) {
        OrderItem item = findItemForUpdate(itemId);
        Order order = findOrderForUpdate(item.getOrderId());
        SupplierSKU sku = findSkuForUpdate(item.getSkuId());

        verifySupplierOwnership(supplierUsername, sku);
        if (!STATUS_PENDING.equals(item.getItemStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Xưởng chỉ có thể từ chối mục hàng khi đang ở trạng thái PENDING.");
        }

        Order updatedOrder = refundSkuAndCancelItem(item, order, sku);
        return buildSingleItemResponse(item, updatedOrder, sku);
    }

    @Transactional
    public OrderItemResponseDTO cancelItemByAdmin(Integer itemId) {
        OrderItem item = findItemForUpdate(itemId);
        Order order = findOrderForUpdate(item.getOrderId());

        if (!STATUS_PENDING.equals(item.getItemStatus()) && !STATUS_IN_PRODUCTION.equals(item.getItemStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Không thể hủy mục hàng đã hoàn tất hoặc đã hủy trước đó.");
        }

        SupplierSKU sku = findSkuForUpdate(item.getSkuId());
        Order updatedOrder = refundSkuAndCancelItem(item, order, sku);
        return buildSingleItemResponse(item, updatedOrder, sku);
    }

    // --- 4. HÀM HỖ TRỢ NỘI BỘ ---

    private Order refundSkuAndCancelItem(OrderItem item, Order order, SupplierSKU sku) {
        int available = safeInt(sku.getAvailableStock());
        int inProduction = safeInt(sku.getInProductionStock());
        if (inProduction < item.getQuantity()) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT,
                    "Số lượng đang sản xuất không hợp lệ để hoàn kho (còn " + inProduction + ", cần hoàn " + item.getQuantity() + ")."
            );
        }

        sku.setAvailableStock(available + item.getQuantity());
        sku.setInProductionStock(inProduction - item.getQuantity());
        supplierSKURepository.save(sku);

        item.setItemStatus(STATUS_CANCELLED);
        orderItemRepository.saveAndFlush(item);

        return syncParentOrder(order);
    }

    private Order syncParentOrder(Order order) {
        List<OrderItem> allItems = orderItemRepository.findByOrderIdOrderByItemIdAsc(order.getOrderId());

        List<OrderItem> activeItems = allItems.stream()
                .filter(i -> !STATUS_CANCELLED.equals(i.getItemStatus()))
                .toList();

        BigDecimal activeTotal = activeItems.stream()
                .map(OrderItem::getSubtotal)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        String newStatus;
        if (activeItems.isEmpty()) {
            newStatus = STATUS_CANCELLED;
        } else if (activeItems.stream().allMatch(i -> STATUS_COMPLETED.equals(i.getItemStatus()))) {
            newStatus = STATUS_COMPLETED;
        } else if (activeItems.stream().anyMatch(
                i -> STATUS_IN_PRODUCTION.equals(i.getItemStatus()) || STATUS_COMPLETED.equals(i.getItemStatus()))) {
            newStatus = STATUS_IN_PRODUCTION;
        } else {
            newStatus = STATUS_PENDING;
        }

        order.setTotalCost(activeTotal);
        order.setStatus(newStatus);
        return orderRepository.save(order);
    }

    private void verifySupplierOwnership(String supplierUsername, SupplierSKU sku) {
        if (supplierUsername == null || !supplierUsername.equals(sku.getSupplierUsername())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bạn không có quyền thao tác mục hàng của xưởng khác.");
        }
    }

    private Account findAccountByUsername(String username) {
        return accountRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản '" + username + "'."));
    }

    private OrderItem findItemForUpdate(Integer itemId) {
        return orderItemRepository.findByIdForUpdate(itemId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy mục hàng #" + itemId + "."));
    }

    private Order findOrderForUpdate(Integer orderId) {
        return orderRepository.findByIdForUpdate(orderId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn hàng #" + orderId + "."));
    }

    private SupplierSKU findSkuForUpdate(Integer skuId) {
        return supplierSKURepository.findByIdForUpdate(skuId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy cấu hình xưởng #" + skuId + "."));
    }

    private Map<Integer, List<OrderItem>> loadItemsGroupedByOrder(List<Order> orders) {
        List<Integer> orderIds = orders.stream().map(Order::getOrderId).toList();
        return orderItemRepository.findByOrderIdInOrderByItemIdAsc(orderIds).stream()
                .collect(Collectors.groupingBy(OrderItem::getOrderId));
    }

    private Map<Integer, String> loadAccountUsernames(Set<Integer> accountIds) {
        if (accountIds.isEmpty()) {
            return Map.of();
        }
        return accountRepository.findAllById(accountIds).stream()
                .collect(Collectors.toMap(Account::getId, Account::getUsername));
    }

    private Map<Integer, ProductTemplate> loadTemplates(Set<Integer> templateIds) {
        if (templateIds.isEmpty()) {
            return Map.of();
        }
        return productTemplateRepository.findAllById(templateIds).stream()
                .collect(Collectors.toMap(ProductTemplate::getTemplateId, Function.identity()));
    }

    private List<OrderResponseDTO> buildOrderResponses(
            List<Order> orders,
            Map<Integer, String> customerUsernameMap,
            Map<Integer, List<OrderItem>> itemsByOrder) {
        List<OrderItem> allItems = itemsByOrder.values().stream()
                .flatMap(List::stream)
                .toList();

        Set<Integer> templateIds = allItems.stream().map(OrderItem::getTemplateId).collect(Collectors.toSet());
        Set<Integer> skuIds = allItems.stream().map(OrderItem::getSkuId).collect(Collectors.toSet());

        Map<Integer, ProductTemplate> templateMap = loadTemplates(templateIds);
        Map<Integer, SupplierSKU> skuMap = skuIds.isEmpty()
                ? Map.of()
                : supplierSKURepository.findAllById(skuIds).stream()
                        .collect(Collectors.toMap(SupplierSKU::getSkuId, Function.identity()));

        return orders.stream()
                .map(order -> {
                    String customerUsername = customerUsernameMap.get(order.getCustomerId());
                    List<OrderItemResponseDTO> itemDtos = itemsByOrder
                            .getOrDefault(order.getOrderId(), List.of())
                            .stream()
                            .map(item -> toItemDTO(
                                    item,
                                    order,
                                    customerUsername,
                                    templateMap.get(item.getTemplateId()),
                                    skuMap.get(item.getSkuId())
                            ))
                            .toList();

                    OrderResponseDTO dto = new OrderResponseDTO();
                    dto.setOrderId(order.getOrderId());
                    dto.setCustomerId(order.getCustomerId());
                    dto.setCustomerUsername(customerUsername);
                    dto.setTotalCost(order.getTotalCost());
                    dto.setStatus(order.getStatus());
                    dto.setCreatedAt(order.getCreatedAt());
                    dto.setItems(itemDtos);
                    return dto;
                })
                .toList();
    }

    private OrderItemResponseDTO buildSingleItemResponse(OrderItem item, Order order, SupplierSKU sku) {
        ProductTemplate template = productTemplateRepository.findById(item.getTemplateId()).orElse(null);
        String customerUsername = accountRepository.findById(order.getCustomerId())
                .map(Account::getUsername)
                .orElse(null);
        return toItemDTO(item, order, customerUsername, template, sku);
    }

    private OrderItemResponseDTO toItemDTO(
            OrderItem item,
            Order order,
            String customerUsername,
            ProductTemplate template,
            SupplierSKU sku) {
        OrderItemResponseDTO dto = new OrderItemResponseDTO();
        dto.setItemId(item.getItemId());
        dto.setOrderId(item.getOrderId());
        dto.setOrderStatus(order != null ? order.getStatus() : null);
        dto.setOrderCreatedAt(order != null ? order.getCreatedAt() : null);
        dto.setCustomerUsername(customerUsername);
        dto.setSkuId(item.getSkuId());
        dto.setTemplateId(item.getTemplateId());
        dto.setTemplateName(template != null ? template.getTemplateName() : null);
        dto.setCategory(template != null ? template.getCategory() : null);
        dto.setSupplierName(sku != null ? sku.getSupplierName() : null);
        dto.setSupplierUsername(sku != null ? sku.getSupplierUsername() : null);
        dto.setLeadTimeDays(sku != null ? sku.getLeadTimeDays() : null);
        dto.setMaxLeadTimeDays(item.getMaxLeadTimeDays());
        dto.setQuantity(item.getQuantity());
        dto.setUnitCost(item.getUnitCost());
        dto.setSubtotal(item.getSubtotal());
        dto.setItemStatus(item.getItemStatus());
        dto.setUpdatedAt(item.getUpdatedAt());
        return dto;
    }

    private int safeInt(Integer value) {
        return value != null ? value : 0;
    }
}