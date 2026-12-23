import axios from 'axios';

const axiosClient = axios.create({
  baseURL: 'http://localhost:8080/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Tự động gắn JWT vào mỗi request gửi đi
axiosClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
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
      | { code?: string; error?: string }
      | undefined;
    const requestUrl = String(error.config?.url || '');

    const isAuthAction =
      requestUrl.includes('/auth/login') ||
      requestUrl.includes('/auth/register') ||
      requestUrl.includes('/auth/logout');

    const isAccountDisabled =
      status === 403 && data?.code === 'ACCOUNT_DISABLED';

    if (!isAuthAction && (status === 401 || isAccountDisabled)) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      localStorage.removeItem('role');

      if (isAccountDisabled) {
        sessionStorage.setItem(
          'auth_notice',
          data?.error || 'Tài khoản đã bị khóa. Vui lòng liên hệ hệ thống.'
        );
      }

      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    return Promise.reject(error);
  }
);

export default axiosClient;