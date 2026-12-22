package com.ssc.backend.repository;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.ssc.backend.entity.SupplierSKU;

import jakarta.persistence.LockModeType;
public interface SupplierSKURepository extends JpaRepository<SupplierSKU, Integer> {
    List<SupplierSKU> findByTemplateIdOrderByBaseCostAsc(Integer templateId);
    List<SupplierSKU> findBySupplierUsername(String supplierUsername);
    java.util.Optional<SupplierSKU> findByTemplateIdAndSupplierUsername(Integer templateId, String supplierUsername);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SupplierSKU s WHERE s.templateId = :templateId ORDER BY s.baseCost ASC, s.skuId ASC")
    List<SupplierSKU> findByTemplateIdForUpdate(@Param("templateId") Integer templateId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT s FROM SupplierSKU s WHERE s.skuId = :skuId")
    java.util.Optional<SupplierSKU> findByIdForUpdate(@Param("skuId") Integer skuId);
    long countByTemplateId(Integer templateId);
}