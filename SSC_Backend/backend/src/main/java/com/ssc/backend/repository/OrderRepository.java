package com.ssc.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ssc.backend.entity.Order;

public interface OrderRepository extends JpaRepository<Order, Integer> {
    // Đổi tham số thành String nếu Order.customerId là String
    List<Order> findByCustomerIdOrderByCreatedAtDesc(Integer customerId);
    List<Order> findAllByOrderByCreatedAtDesc();
}