package com.ssc.backend.service;

import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.mail.MailSendException;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.HtmlUtils;

@Service
public class EmailService {

    private static final Logger log = LoggerFactory.getLogger(EmailService.class);

    private final RestClient restClient;
    private final String gasMailUrl;
    private final String gasMailSecret;
    private final String fromName;

    public EmailService(
            @Value("${app.mail.gas-url:}") String gasMailUrl,
            @Value("${app.mail.gas-secret:}") String gasMailSecret,
            @Value("${app.mail.from-name:SSC System}") String fromName) {
        this.gasMailUrl = gasMailUrl == null ? "" : gasMailUrl.trim();
        this.gasMailSecret = gasMailSecret == null ? "" : gasMailSecret.trim();
        this.fromName = (fromName == null || fromName.isBlank()) ? "SSC System" : fromName.trim();

        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .followRedirects(HttpClient.Redirect.NORMAL)
                .build();
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(15));

        this.restClient = RestClient.builder()
                .requestFactory(requestFactory)
                .build();
    }

    public void sendOtpEmail(
            String toEmail,
            String username,
            String otp,
            int expiryMinutes,
            OtpPurpose purpose) {
        if (gasMailUrl.isBlank() || gasMailSecret.isBlank()) {
            log.error("Chua cau hinh GAS_MAIL_URL hoac GAS_MAIL_SECRET.");
            throw new MailSendException("Thiếu cấu hình Google Apps Script gửi email.");
        }

        boolean isRegister = purpose == OtpPurpose.REGISTER_VERIFY;

        String subject = isRegister
                ? "[SSC] Mã OTP xác thực đăng ký tài khoản"
                : "[SSC] Mã OTP đặt lại mật khẩu";

        String actionDesc = isRegister
                ? "xác thực email để kích hoạt tài khoản SSC"
                : "đặt lại mật khẩu cho tài khoản SSC";

        String safeUsername = HtmlUtils.htmlEscape(username == null ? "" : username);
        String safeOtp = HtmlUtils.htmlEscape(otp == null ? "" : otp);

        String htmlContent = """
                <p>Xin chào %s,</p>
                <p>Bạn vừa yêu cầu %s (tên đăng nhập: <strong>%s</strong>).</p>
                <p>Mã OTP 6 chữ số của bạn là: <strong style="font-size:20px;letter-spacing:2px;">%s</strong></p>
                <p>Mã có hiệu lực trong %d phút và chỉ sử dụng được một lần.<br>
                Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.</p>
                """.formatted(safeUsername, actionDesc, safeUsername, safeOtp, expiryMinutes);

        Map<String, Object> payload = Map.of(
                "secret", gasMailSecret,
                "to", toEmail,
                "subject", subject,
                "htmlContent", htmlContent,
                "fromName", fromName
        );

        try {
            String response = restClient.post()
                    .uri(gasMailUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            if (response == null || !response.replaceAll("\\s+", "").contains("\"ok\":true")) {
                String preview = response == null ? "null"
                        : (response.length() > 500 ? response.substring(0, 500) + "..." : response);
                log.error("Google Apps Script tra ve loi khi gui OTP toi {}: {}", toEmail, preview);
                throw new MailSendException("Google Apps Script trả về lỗi khi gửi OTP.");
            }
        } catch (MailSendException ex) {
            throw ex;
        } catch (Exception ex) {
            log.error("Loi goi Google Apps Script gui OTP toi {}: {}", toEmail, ex.getMessage(), ex);
            throw new MailSendException("Không thể gửi email qua Google Apps Script.", ex);
        }
    }
}