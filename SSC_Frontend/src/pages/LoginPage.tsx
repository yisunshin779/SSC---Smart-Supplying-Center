import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import axiosClient from '../api/axiosClient';
import { extractApiError } from '../api/accountApi';

interface AuthResponse {
  token: string;
  username: string;
  role: string;
}

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // Nhận thông báo từ axiosClient khi tài khoản bị khóa hoặc chưa xác thực giữa phiên làm việc
  useEffect(() => {
    const notice = sessionStorage.getItem('auth_notice');
    if (notice) {
      setError(notice);
      sessionStorage.removeItem('auth_notice');
    }
  }, []);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setUnverifiedEmail('');

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post<AuthResponse>('/auth/login', {
        username: trimmedUsername,
        password,
      });

      const { token, username: loggedUser, role } = res.data;

      localStorage.setItem('token', token);
      localStorage.setItem('username', loggedUser);
      localStorage.setItem('role', role);

      if (role === 'ROLE_ADMIN') {
        navigate('/admin', { replace: true });
      } else if (role === 'ROLE_SUPPLIER') {
        navigate('/supplier', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as
          | { code?: string; email?: string; error?: string }
          | undefined;
        if (status === 403 && data?.code === 'EMAIL_NOT_VERIFIED') {
          setNeedsVerification(true);
          setUnverifiedEmail(data.email || '');
        }
      }

      setError(
        extractApiError(
          err,
          'Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoVerify = () => {
    const target = unverifiedEmail
      ? `/verify-email?email=${encodeURIComponent(unverifiedEmail)}`
      : '/verify-email';
    navigate(target, {
      state: { email: unverifiedEmail, sentJustNow: false },
    });
  };

  return (
    <div className="flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md border border-slate-200">
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-6">
          Đăng nhập SSC
        </h2>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-600 text-sm">
            <div>{error}</div>
            {needsVerification && (
              <button
                type="button"
                onClick={handleGoVerify}
                className="mt-2 block text-blue-700 font-semibold hover:underline cursor-pointer"
              >
                Nhập mã OTP / Gửi lại mã xác thực →
              </button>
            )}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tên đăng nhập
            </label>
            <input
              id="login-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-700"
              >
                Mật khẩu
              </label>
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-blue-600 hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded transition-colors cursor-pointer"
          >
            {loading ? 'Đang xác thực...' : 'Đăng nhập'}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="text-blue-600 hover:underline font-medium">
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </div>
  );
}