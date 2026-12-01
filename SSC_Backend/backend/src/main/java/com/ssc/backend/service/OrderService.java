package com.ssc.backend.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssc.backend.entity.Account;
import com.ssc.backend.entity.Order;
import com.ssc.backend.entity.SupplierSKU;
import com.ssc.backend.repository.AccountRepository;
import com.ssc.backend.repository.OrderRepository;
import com.ssc.backend.repository.SupplierSKURepository;

import lombok.RequiredArgsConstructor;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final SupplierSelectionService supplierSelectionService;
    private final OrderRepository orderRepository;
    private final SupplierSKURepository supplierSKURepository;
    private final AccountRepository accountRepository;

    @Transactional
    public Order placeOrder(String username, Integer templateId, Integer quantity, Integer maxLeadTime) {
        if (quantity == null || quantity < 1) {
            throw new IllegalArgumentException("Số lượng đặt hàng phải lớn hơn 0!");
        }

        // 1. Lấy tài khoản khách hàng từ username giải mã trong JWT
        Account customer = accountRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản khách hàng!"));

        // 2. Chạy thuật toán tìm xưởng tối ưu
        SupplierSKU optimalSupplier = supplierSelectionService.findOptimalSupplierEntity(templateId, quantity, maxLeadTime);
        if (optimalSupplier == null) {
            throw new RuntimeException("Không tìm thấy xưởng gia công phù hợp với số lượng và thời gian yêu cầu!");
        }

        // 3. Trừ lùi tồn kho và chuyển sang trạng thái đang sản xuất
        optimalSupplier.setAvailableStock(optimalSupplier.getAvailableStock() - quantity);
        optimalSupplier.setInProductionStock(optimalSupplier.getInProductionStock() + quantity);
        supplierSKURepository.save(optimalSupplier);

        // 4. Khởi tạo và lưu đơn hàng xuống SQL Server
        Order order = new Order();
        order.setCustomerId(customer.getId()); 
        order.setSkuId(optimalSupplier.getSkuId());
        order.setQuantity(quantity);
        order.setTotalCost(optimalSupplier.getBaseCost().multiply(BigDecimal.valueOf(quantity)));
        order.setStatus("IN_PRODUCTION");

        return orderRepository.save(order);
    }

    public List<Order> getOrdersByCustomerUsername(String username) {
        Account customer = accountRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy tài khoản khách hàng!"));

        return orderRepository.findByCustomerId(customer.getId()); 
    }
}