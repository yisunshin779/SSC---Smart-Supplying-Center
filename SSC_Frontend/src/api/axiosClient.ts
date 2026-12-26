import axios from 'axios';

// Khớp tường minh với PUBLIC_AUTH_PATHS trong JwtAuthenticationFilter.java
const PUBLIC_AUTH_PATHS = [
  '/auth/login',
  '/auth/register',
  '/auth/logout',
  '/auth/verify-email',
  '/auth/resend-verification-otp',
  '/auth/forgot-password',
  '/auth/verify-reset-otp',
  '/auth/reset-password',
] as const;

function isPublicAuthRequest(url?: string): boolean {
  if (!url) return false;
  const path = url.split('?')[0];
  return PUBLIC_AUTH_PATHS.some(
    (authPath) => path === authPath || path.endsWith(authPath)
  );
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:8080/api'
).replace(/\/+$/, '');

const axiosClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Tự động gắn JWT vào request (tránh đính token cũ vào các API auth/OTP công khai, nhưng giữ lại cho /auth/logout)
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    const path = config.url ? config.url.split('?')[0] : '';
    const isLogout = path.endsWith('/auth/logout');

    if (token && (!isPublicAuthRequest(config.url) || isLogout)) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data as
      | { code?: string; error?: string; email?: string }
      | undefined;

    const isAuthAction = isPublicAuthRequest(error.config?.url);
    const isDisabled = status === 403 && data?.code === 'ACCOUNT_DISABLED';
    const isEmailNotVerified =
      status === 403 && data?.code === 'EMAIL_NOT_VERIFIED';
    const isBlockedAccount = isDisabled || isEmailNotVerified;

    if (!isAuthAction && (status === 401 || isBlockedAccount)) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      localStorage.removeItem('role');

      if (isBlockedAccount) {
        const fallbackMessage = isEmailNotVerified
          ? 'Tài khoản chưa xác thực email. Vui lòng nhập mã OTP 6 chữ số để kích hoạt.'
          : 'Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống.';
        sessionStorage.setItem('auth_notice', data?.error || fallbackMessage);
      }

      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;