package com.ssc.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class EmailService {

    private final JavaMailSender mailSender;
    private final String fromAddress;

    public EmailService(
            JavaMailSender mailSender,
            @Value("${app.mail.from:no-reply@ssc.local}") String fromAddress) {
        this.mailSender = mailSender;
        this.fromAddress = fromAddress;
    }

    public void sendOtpEmail(
            String toEmail,
            String username,
            String otp,
            int expiryMinutes,
            OtpPurpose purpose) {
        boolean isRegister = purpose == OtpPurpose.REGISTER_VERIFY;

        String subject = isRegister
                ? "[SSC] Mã OTP xác thực đăng ký tài khoản"
                : "[SSC] Mã OTP đặt lại mật khẩu";

        String actionDesc = isRegister
                ? "xác thực email để kích hoạt tài khoản SSC"
                : "đặt lại mật khẩu cho tài khoản SSC";

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(fromAddress);
        message.setTo(toEmail);
        message.setSubject(subject);
        message.setText("""
                Xin chào %s,

                Bạn vừa yêu cầu %s (tên đăng nhập: %s).
                Mã OTP 6 chữ số của bạn là: %s

                Mã có hiệu lực trong %d phút và chỉ sử dụng được một lần.
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
                """.formatted(username, actionDesc, username, otp, expiryMinutes));

        mailSender.send(message);
    }
}