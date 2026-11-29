package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.repository.ProductTemplateRepository;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductTemplateRepository productTemplateRepository;

    public ProductController(ProductTemplateRepository productTemplateRepository) {
        this.productTemplateRepository = productTemplateRepository;
    }

    @GetMapping
    public ResponseEntity<List<ProductTemplate>> getAllProducts() {
        return ResponseEntity.ok(productTemplateRepository.findAll());
    }
}