import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import { extractApiError, type CreatableRole } from "../api/accountApi";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<CreatableRole>("ROLE_CUSTOMER");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    const trimmedUsername = username.trim();
    const trimmedFullName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();

    if (!USERNAME_REGEX.test(trimmedUsername)) {
      setError(
        "Tên đăng nhập chỉ gồm chữ, số, dấu . _ - và dài từ 3 đến 50 ký tự."
      );
      return;
    }
    if (trimmedFullName.length > 120) {
      setError("Tên hiển thị không được vượt quá 120 ký tự.");
      return;
    }
    if (
      !normalizedEmail ||
      normalizedEmail.length > 255 ||
      !EMAIL_REGEX.test(normalizedEmail)
    ) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (!password.trim() || password.length < 6) {
      setError(
        "Mật khẩu phải có tối thiểu 6 ký tự và không được toàn khoảng trắng."
      );
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post<string>("/auth/register", {
        username: trimmedUsername,
        fullName: trimmedFullName || null,
        email: normalizedEmail,
        password,
        role,
      });

      const message =
        typeof res.data === "string" && res.data.trim()
          ? res.data
          : "Đăng ký tài khoản thành công!";
      setSuccess(message);

      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);
    } catch (err) {
      setError(
        extractApiError(
          err,
          "Đăng ký thất bại. Vui lòng kiểm tra lại thông tin đã nhập."
        )
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center py-14 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md border border-slate-200">
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-6">
          Đăng ký tài khoản SSC
        </h2>

        {error && (
          <div className="mb-4 p-3 rounded bg-red-50 border border-red-200 text-red-600 text-sm">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm">
            {success} Đang chuyển sang trang đăng nhập...
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label
              htmlFor="register-username"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tên đăng nhập *
            </label>
            <input
              id="register-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
              placeholder="VD: customer_01"
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="register-fullname"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Tên hiển thị (tùy chọn)
            </label>
            <input
              id="register-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={120}
              placeholder="VD: Nguyễn Văn A hoặc Xưởng Cơ khí ABC"
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Email khôi phục mật khẩu *
            </label>
            <input
              id="register-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              maxLength={255}
              required
              placeholder="ten@example.com"
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Mật khẩu * (tối thiểu 6 ký tự)
            </label>
            <input
              id="register-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="register-confirm"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Xác nhận mật khẩu *
            </label>
            <input
              id="register-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              required
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="register-role"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Loại tài khoản *
            </label>
            <select
              id="register-role"
              value={role}
              onChange={(e) => setRole(e.target.value as CreatableRole)}
              className="w-full px-3 py-2 border border-slate-300 rounded bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ROLE_CUSTOMER">Khách hàng</option>
              <option value="ROLE_SUPPLIER">Nhà cung ứng</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={loading || Boolean(success)}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded transition-colors cursor-pointer"
          >
            {loading ? "Đang xử lý..." : "Đăng ký"}
          </button>
        </form>

        <p className="mt-5 text-center text-sm text-slate-600">
          Đã có tài khoản?{" "}
          <Link to="/login" className="text-blue-600 hover:underline font-medium">
            Đăng nhập ngay
          </Link>
        </p>
      </div>
    </div>
  );
}