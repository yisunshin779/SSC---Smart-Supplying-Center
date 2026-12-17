package com.ssc.backend.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.ssc.backend.entity.Order;

import jakarta.persistence.LockModeType;

public interface OrderRepository extends JpaRepository<Order, Integer> {
    // Đổi tham số thành String nếu Order.customerId là String
    List<Order> findByCustomerIdOrderByCreatedAtDesc(Integer customerId);
    List<Order> findAllByOrderByCreatedAtDesc();
    // Thêm import: Optional, Lock, Query, Param, LockModeType
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT o FROM Order o WHERE o.orderId = :orderId")
    Optional<Order> findByIdForUpdate(@Param("orderId") Integer orderId);
}