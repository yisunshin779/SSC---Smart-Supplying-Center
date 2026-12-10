package com.ssc.backend.repository;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ssc.backend.entity.SupplierSKU;
public interface SupplierSKURepository extends JpaRepository<SupplierSKU, Integer> {
    List<SupplierSKU> findByTemplateIdOrderByBaseCostAsc(Integer templateId);
    List<SupplierSKU> findBySupplierUsername(String supplierUsername);
    java.util.Optional<SupplierSKU> findByTemplateIdAndSupplierUsername(Integer templateId, String supplierUsername);
}