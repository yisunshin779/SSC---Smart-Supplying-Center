package com.ssc.backend.controller;

import java.util.List;
import java.util.Objects;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.ssc.backend.entity.ProductTemplate;
import com.ssc.backend.service.ProductService;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    public ResponseEntity<List<ProductTemplate>> getProducts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String category) {
        List<ProductTemplate> cached = productService.getAllProducts();
        return ResponseEntity.ok(productService.filterProducts(cached, q, category));
    }

    @GetMapping("/products/categories")
    public ResponseEntity<List<String>> getCategories() {
        List<String> categories = productService.getAllProducts().stream()
                .map(ProductTemplate::getCategory)
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .toList();
        return ResponseEntity.ok(categories);
    }
}