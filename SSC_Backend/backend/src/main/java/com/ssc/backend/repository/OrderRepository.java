package com.ssc.backend.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ssc.backend.entity.Order;

public interface OrderRepository extends JpaRepository<Order, Integer> {
    List<Order> findByCustomerId(Integer customerId);
}