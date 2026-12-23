import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import { extractApiError } from "../api/accountApi";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface VerifyLocationState {
  email?: string;
  sentJustNow?: boolean;
}

export default function VerifyEmailPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const state = (location.state as VerifyLocationState | null) ?? null;

  const initialEmail = state?.email || searchParams.get("email") || "";
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(state?.sentJustNow ? 60 : 0);

  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    state?.sentJustNow
      ? `Mã OTP 6 chữ số đã được gửi tới ${initialEmail}. Vui lòng kiểm tra hộp thư (kể cả mục Spam).`
      : ""
  );
  const [success, setSuccess] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const redirectTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSuccess("");

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    if (cleanOtp.length !== 6) {
      setError("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }

    setVerifying(true);
    try {
      const res = await axiosClient.post<{ message?: string }>(
        "/auth/verify-email",
        { email: normalizedEmail, otp: cleanOtp }
      );
      setSuccess(
        res.data?.message ||
          "Xác thực email thành công! Bạn có thể đăng nhập."
      );
      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);
    } catch (err) {
      setError(extractApiError(err, "Xác thực OTP thất bại."));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError("");
    setInfo("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError("Vui lòng nhập đúng email để nhận lại mã OTP.");
      return;
    }

    setResending(true);
    try {
      const res = await axiosClient.post<{ message?: string }>(
        "/auth/resend-verification-otp",
        { email: normalizedEmail }
      );
      setInfo(
        res.data?.message ||
          "Nếu email đang chờ xác thực, mã OTP mới đã được gửi."
      );
      setOtp("");
      setCooldown(60);
    } catch (err) {
      setError(extractApiError(err, "Không thể gửi lại mã OTP."));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md border border-slate-200">
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-2">
          Xác thực email SSC
        </h2>
        <p className="text-sm text-center text-slate-500 mb-6">
          Nhập đủ 6 chữ số OTP đã gửi qua email để kích hoạt tài khoản trước khi đăng nhập.
        </p>

        {info && (
          <div className="mb-4 p-3 rounded bg-blue-50 border border-blue-200 text-blue-700 text-sm">
            {info}
          </div>
        )}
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

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label
              htmlFor="verify-email"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Email đăng ký
            </label>
            <input
              id="verify-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="ten@example.com"
              className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="verify-otp"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Mã OTP (6 chữ số)
            </label>
            <input
              id="verify-otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otp}
              onChange={(e) =>
                setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
              }
              required
              placeholder="••••••"
              className="w-full px-3 py-2.5 text-center text-xl font-bold tracking-[0.5em] border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={verifying || Boolean(success)}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded transition-colors cursor-pointer"
          >
            {verifying ? "Đang xác thực..." : "Xác nhận OTP"}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={handleResend}
            disabled={cooldown > 0 || resending || Boolean(success)}
            className="text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline font-medium cursor-pointer disabled:cursor-not-allowed"
          >
            {resending
              ? "Đang gửi..."
              : cooldown > 0
                ? `Gửi lại mã sau ${cooldown}s`
                : "Gửi lại mã OTP"}
          </button>

          <Link to="/login" className="text-slate-600 hover:underline">
            Về đăng nhập
          </Link>
        </div>
      </div>
    </div>
  );
}