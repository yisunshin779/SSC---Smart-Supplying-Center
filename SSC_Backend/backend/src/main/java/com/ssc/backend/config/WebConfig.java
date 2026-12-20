package com.ssc.backend.config;

import java.nio.file.Paths;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${app.upload-dir:uploads}")
    private String uploadDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String uri = Paths.get(uploadDir).toAbsolutePath().normalize().toUri().toString();
        if (!uri.endsWith("/")) {
            uri = uri + "/";
        }
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(uri);
    }
}