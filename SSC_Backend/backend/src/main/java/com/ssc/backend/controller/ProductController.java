package com.ssc.backend.controller;

import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.repository.ProductTemplateRepository;
import com.ssc.backend.service.ProductService;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductTemplateRepository productTemplateRepository;
    private final ProductService productService;

    public ProductController(ProductTemplateRepository productTemplateRepository, ProductService productService) {
        this.productTemplateRepository = productTemplateRepository;
        this.productService = productService;
    }

    @GetMapping
    public ResponseEntity<List<ProductTemplate>> getAllProducts() {
        return ResponseEntity.ok(productService.getAllProducts());
    }
}