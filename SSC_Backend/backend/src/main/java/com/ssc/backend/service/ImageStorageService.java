package com.ssc.backend.service;

import java.io.BufferedInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class ImageStorageService {

    private final Path productDir;

    public ImageStorageService(@Value("${app.upload-dir:uploads}") String uploadDir) {
        this.productDir = Paths.get(uploadDir).toAbsolutePath().normalize().resolve("products");
        try {
            Files.createDirectories(this.productDir);
        } catch (IOException ex) {
            throw new IllegalStateException("Không thể tạo thư mục lưu ảnh: " + this.productDir, ex);
        }
    }

    public String storeProductImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vui lòng chọn file ảnh.");
        }

        try (BufferedInputStream in = new BufferedInputStream(file.getInputStream())) {
            in.mark(16);
            byte[] header = in.readNBytes(12);
            String ext = detectImageExtension(header);
            if (ext == null) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        "Chỉ chấp nhận file ảnh thật định dạng PNG, JPEG hoặc WebP."
                );
            }
            in.reset();

            String filename = UUID.randomUUID() + ext;
            Path target = this.productDir.resolve(filename).normalize();
            if (!target.startsWith(this.productDir)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Đường dẫn lưu file không hợp lệ.");
            }

            Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            return "/uploads/products/" + filename;
        } catch (IOException ex) {
            throw new ResponseStatusException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "Không thể lưu file ảnh lên máy chủ.",
                    ex
            );
        }
    }

    private String detectImageExtension(byte[] h) {
        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (h.length >= 8
                && (h[0] & 0xFF) == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47
                && h[4] == 0x0D && h[5] == 0x0A && h[6] == 0x1A && h[7] == 0x0A) {
            return ".png";
        }
        // JPEG: FF D8 FF
        if (h.length >= 3
                && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }
        // WebP: RIFF (offset 0) + WEBP (offset 8)
        if (h.length >= 12
                && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') {
            return ".webp";
        }
        return null;
    }
}