import { useEffect, useState, type FormEvent } from "react";
import {
  accountApi,
  extractApiError,
  ROLE_BADGE_CLASSES,
  ROLE_LABELS,
  type AccountProfile,
} from "../api/accountApi";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN");
}

export default function ProfilePage() {
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Form cập nhật hồ sơ
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState("");
  const [profileError, setProfileError] = useState("");

  // Form đổi mật khẩu
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState("");
  const [passwordError, setPasswordError] = useState("");

  useEffect(() => {
    let active = true;
    const fetchProfile = async () => {
      try {
        setLoading(true);
        setLoadError("");
        const data = await accountApi.getMyProfile();
        if (!active) return;
        setProfile(data);
        setFullName(data.fullName ?? "");
        setEmail(data.email ?? "");
      } catch (err) {
        if (!active) return;
        setLoadError(
          extractApiError(err, "Không thể tải thông tin hồ sơ tài khoản.")
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProfile();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    setProfileError("");

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (trimmedName.length > 120) {
      setProfileError("Tên hiển thị không được vượt quá 120 ký tự.");
      return;
    }
    if (trimmedEmail && !EMAIL_REGEX.test(trimmedEmail)) {
      setProfileError("Địa chỉ email không hợp lệ.");
      return;
    }

    try {
      setSavingProfile(true);
      const updated = await accountApi.updateMyProfile({
        fullName: trimmedName || null,
        email: trimmedEmail || null,
      });
      setProfile(updated);
      setFullName(updated.fullName ?? "");
      setEmail(updated.email ?? "");
      setProfileMsg("Đã cập nhật thông tin hồ sơ.");
    } catch (err) {
      setProfileError(
        extractApiError(err, "Cập nhật hồ sơ thất bại. Vui lòng thử lại.")
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg("");
    setPasswordError("");

    if (!currentPassword) {
      setPasswordError("Vui lòng nhập mật khẩu hiện tại.");
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError("Mật khẩu mới phải có tối thiểu 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Mật khẩu xác nhận không khớp.");
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError("Mật khẩu mới phải khác mật khẩu hiện tại.");
      return;
    }

    try {
      setSavingPassword(true);
      const res = await accountApi.changePassword({
        currentPassword,
        newPassword,
      });
      setPasswordMsg(res.message || "Đổi mật khẩu thành công.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(
        extractApiError(err, "Đổi mật khẩu thất bại. Vui lòng kiểm tra lại.")
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12 text-slate-500 text-sm">
        Đang tải thông tin tài khoản...
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 text-sm">
          {loadError || "Không tìm thấy thông tin tài khoản."}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Hồ sơ cá nhân</h1>
        <p className="text-sm text-slate-500 mt-1">
          Quản lý thông tin hiển thị, email khôi phục và mật khẩu đăng nhập của bạn.
        </p>
      </div>

      {/* Tổng quan tài khoản (chỉ đọc) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <span className="text-lg font-semibold text-slate-900">
                {profile.username}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  ROLE_BADGE_CLASSES[profile.role]
                }`}
              >
                {ROLE_LABELS[profile.role]}
              </span>
              <span
                className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                  profile.enabled
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}
              >
                {profile.enabled ? "Đang hoạt động" : "Đã khóa"}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Tên đăng nhập được cố định để đảm bảo liên kết JWT và dữ liệu xưởng.
            </p>
          </div>
          <div className="text-xs text-slate-500 text-right">
            <div>Mã tài khoản: #{profile.id}</div>
            <div>Ngày tạo: {formatDateTime(profile.createdAt)}</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Form cập nhật thông tin */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Thông tin tài khoản
          </h2>

          {profileMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-3 py-2">
              {profileMsg}
            </div>
          )}
          {profileError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
              {profileError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Tên đăng nhập (không thể sửa)
            </label>
            <input
              type="text"
              value={profile.username}
              disabled
              className="w-full rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label
              htmlFor="profile-fullname"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Tên hiển thị
            </label>
            <input
              id="profile-fullname"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              maxLength={120}
              placeholder="Ví dụ: Nguyễn Văn A"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              maxLength={255}
              placeholder="ten@example.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {profile.email && (
              <p className="text-xs text-slate-400 mt-1">
                Nếu bỏ trống trường này khi lưu, hệ thống sẽ giữ nguyên email hiện tại.
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold py-2 rounded-lg transition-colors cursor-pointer"
          >
            {savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
          </button>
        </form>

        {/* Form đổi mật khẩu */}
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Đổi mật khẩu
          </h2>

          {passwordMsg && (
            <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-3 py-2">
              {passwordMsg}
            </div>
          )}
          {passwordError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
              {passwordError}
            </div>
          )}

          <div>
            <label
              htmlFor="current-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Mật khẩu hiện tại
            </label>
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Mật khẩu mới (tối thiểu 6 ký tự)
            </label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Xác nhận mật khẩu mới
            </label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            type="submit"
            disabled={savingPassword}
            className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-sm font-semibold py-2 rounded-lg transition-colors cursor-pointer"
          >
            {savingPassword ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
          </button>
        </form>
      </div>
    </div>
  );
}