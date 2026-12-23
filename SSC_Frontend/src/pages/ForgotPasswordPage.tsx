import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import axiosClient from "../api/axiosClient";
import { extractApiError } from "../api/accountApi";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Step = "EMAIL" | "OTP" | "NEW_PASSWORD";

export default function ForgotPasswordPage() {
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>("EMAIL");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [success, setSuccess] = useState("");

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

  const handleSendOtp = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    if (cooldown > 0 && !e) return;

    setError("");
    setInfo("");

    const normalizedEmail = email.trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post<{ message?: string }>(
        "/auth/forgot-password",
        { email: normalizedEmail }
      );
      setEmail(normalizedEmail);
      setOtp("");
      setCooldown(60);
      setStep("OTP");
      setInfo(
        res.data?.message ||
          "Nếu email tồn tại trong hệ thống, mã OTP đặt lại mật khẩu đã được gửi."
      );
    } catch (err) {
      setError(extractApiError(err, "Không thể gửi mã OTP."));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");

    const cleanOtp = otp.replace(/\D/g, "").slice(0, 6);
    if (cleanOtp.length !== 6) {
      setError("Mã OTP phải gồm đúng 6 chữ số.");
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post<{
        message?: string;
        resetToken: string;
      }>("/auth/verify-reset-otp", {
        email: email.trim().toLowerCase(),
        otp: cleanOtp,
      });
      setResetToken(res.data.resetToken);
      setStep("NEW_PASSWORD");
      setInfo(
        res.data.message ||
          "Xác thực OTP thành công. Hãy thiết lập mật khẩu mới."
      );
    } catch (err) {
      setError(extractApiError(err, "Mã OTP không chính xác hoặc đã hết hạn."));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setSuccess("");

    if (!newPassword.trim() || newPassword.length < 6) {
      setError(
        "Mật khẩu mới phải có tối thiểu 6 ký tự và không được toàn khoảng trắng."
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      return;
    }

    setLoading(true);
    try {
      const res = await axiosClient.post<{ message?: string }>(
        "/auth/reset-password",
        {
          email: email.trim().toLowerCase(),
          resetToken,
          newPassword,
        }
      );
      setSuccess(
        res.data?.message ||
          "Đặt lại mật khẩu thành công! Đang chuyển sang trang đăng nhập..."
      );
      redirectTimerRef.current = window.setTimeout(() => {
        navigate("/login", { replace: true });
      }, 1500);
    } catch (err) {
      setError(extractApiError(err, "Đặt lại mật khẩu thất bại."));
    } finally {
      setLoading(false);
    }
  };

  const stepIndex = step === "EMAIL" ? 1 : step === "OTP" ? 2 : 3;

  return (
    <div className="flex items-center justify-center py-16 px-4">
      <div className="w-full max-w-md bg-white p-8 rounded-lg shadow-md border border-slate-200">
        <h2 className="text-2xl font-bold text-center text-slate-800 mb-2">
          Quên mật khẩu SSC
        </h2>
        <p className="text-xs text-center text-slate-500 mb-5">
          Bước {stepIndex}/3:{" "}
          {step === "EMAIL"
            ? "Nhập email đã đăng ký"
            : step === "OTP"
              ? "Nhập mã OTP 6 chữ số"
              : "Thiết lập mật khẩu mới"}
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
            {success}
          </div>
        )}

        {step === "EMAIL" && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Email tài khoản
              </label>
              <input
                id="forgot-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="ten@example.com"
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || cooldown > 0}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded transition-colors cursor-pointer"
            >
              {loading
                ? "Đang gửi OTP..."
                : cooldown > 0
                  ? `Thử lại sau ${cooldown}s`
                  : "Gửi mã OTP"}
            </button>
          </form>
        )}

        {step === "OTP" && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="text-xs text-slate-600">
              Email nhận mã: <strong className="text-slate-900">{email}</strong>
            </div>

            <div>
              <label
                htmlFor="forgot-otp"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Mã OTP (6 chữ số)
              </label>
              <input
                id="forgot-otp"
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
              disabled={loading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded transition-colors cursor-pointer"
            >
              {loading ? "Đang kiểm tra OTP..." : "Xác nhận OTP"}
            </button>

            <div className="flex items-center justify-between text-sm pt-1">
              <button
                type="button"
                onClick={() => handleSendOtp()}
                disabled={cooldown > 0 || loading}
                className="text-blue-600 hover:underline disabled:text-slate-400 disabled:no-underline font-medium cursor-pointer disabled:cursor-not-allowed"
              >
                {cooldown > 0 ? `Gửi lại sau ${cooldown}s` : "Gửi lại mã OTP"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep("EMAIL");
                  setOtp("");
                  setError("");
                  setInfo("");
                }}
                className="text-slate-600 hover:underline cursor-pointer"
              >
                Đổi email
              </button>
            </div>
          </form>
        )}

        {step === "NEW_PASSWORD" && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label
                htmlFor="reset-new-password"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Mật khẩu mới (tối thiểu 6 ký tự)
              </label>
              <input
                id="reset-new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Xác nhận mật khẩu mới
              </label>
              <input
                id="reset-confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || Boolean(success)}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-semibold rounded transition-colors cursor-pointer"
            >
              {loading ? "Đang lưu mật khẩu..." : "Đặt lại mật khẩu"}
            </button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-slate-600">
          Nhớ mật khẩu rồi?{" "}
          <Link to="/login" className="text-blue-600 hover:underline font-medium">
            Đăng nhập
          </Link>
        </p>
      </div>
    </div>
  );
}