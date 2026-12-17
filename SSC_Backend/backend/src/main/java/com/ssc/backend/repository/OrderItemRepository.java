package com.ssc.backend.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.ssc.backend.entity.OrderItem;

import jakarta.persistence.LockModeType;

public interface OrderItemRepository extends JpaRepository<OrderItem, Integer> {
    List<OrderItem> findByOrderIdOrderByItemIdAsc(Integer orderId);
    List<OrderItem> findByOrderIdInOrderByItemIdAsc(Collection<Integer> orderIds);
    List<OrderItem> findBySkuIdInOrderByItemIdDesc(Collection<Integer> skuIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT oi FROM OrderItem oi WHERE oi.itemId = :itemId")
    Optional<OrderItem> findByIdForUpdate(@Param("itemId") Integer itemId);
}