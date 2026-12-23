import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  accountApi,
  extractApiError,
  ROLE_BADGE_CLASSES,
  ROLE_LABELS,
  type AccountProfile,
  type AccountRole,
  type CreatableRole,
} from "../api/accountApi";

const USERNAME_REGEX = /^[a-zA-Z0-9._-]{3,50}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("vi-VN");
}

export default function AdminAccountsTab() {
  const currentUsername = localStorage.getItem("username") || "";

  const [accounts, setAccounts] = useState<AccountProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionMsg, setActionMsg] = useState("");

  // Bộ lọc
  const [keywordInput, setKeywordInput] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [roleFilter, setRoleFilter] = useState<AccountRole | "">("");
  const [enabledFilter, setEnabledFilter] = useState<"all" | "true" | "false">(
    "all"
  );

  // Form tạo tài khoản mới (chỉ Khách hàng / Nhà cung ứng)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<CreatableRole>("ROLE_SUPPLIER");
  const [newFullName, setNewFullName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchAccounts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await accountApi.listAccounts({
        keyword: appliedKeyword,
        role: roleFilter,
        enabled: enabledFilter,
      });
      setAccounts(data);
    } catch (err) {
      setError(
        extractApiError(err, "Không thể tải danh sách tài khoản hệ thống.")
      );
    } finally {
      setLoading(false);
    }
  }, [appliedKeyword, roleFilter, enabledFilter]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  const handleFilterSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedKeyword(keywordInput);
  };

  const resetCreateForm = () => {
    setNewUsername("");
    setNewPassword("");
    setNewRole("ROLE_SUPPLIER");
    setNewFullName("");
    setNewEmail("");
    setCreateError("");
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError("");
    setActionMsg("");

    const username = newUsername.trim();
    const fullName = newFullName.trim();
    const email = newEmail.trim().toLowerCase();

    if (!USERNAME_REGEX.test(username)) {
      setCreateError(
        "Username chỉ gồm chữ, số, dấu . _ - và dài từ 3 đến 50 ký tự."
      );
      return;
    }
    if (newPassword.length < 6) {
      setCreateError("Mật khẩu phải có tối thiểu 6 ký tự.");
      return;
    }
    if (fullName.length > 120) {
      setCreateError("Tên hiển thị không được vượt quá 120 ký tự.");
      return;
    }
    if (email && !EMAIL_REGEX.test(email)) {
      setCreateError("Địa chỉ email không hợp lệ.");
      return;
    }

    try {
      setCreating(true);
      const created = await accountApi.createAccount({
        username,
        password: newPassword,
        role: newRole,
        fullName: fullName || null,
        email: email || null,
      });
      setActionMsg(
        `Đã tạo tài khoản "${created.username}" (${ROLE_LABELS[created.role]}).`
      );
      resetCreateForm();
      setShowCreateForm(false);
      await fetchAccounts();
    } catch (err) {
      setCreateError(extractApiError(err, "Tạo tài khoản thất bại."));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (account: AccountProfile) => {
    setError("");
    setActionMsg("");

    const nextEnabled = !account.enabled;
    const actionText = nextEnabled ? "mở khóa" : "khóa";
    if (
      !window.confirm(
        `Bạn có chắc muốn ${actionText} tài khoản "${account.username}"?`
      )
    ) {
      return;
    }

    try {
      setUpdatingId(account.id);
      const updated = await accountApi.updateAccountStatus(
        account.id,
        nextEnabled
      );
      setAccounts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setActionMsg(
        `Đã ${actionText} tài khoản "${updated.username}" thành công.`
      );
    } catch (err) {
      setError(
        extractApiError(err, `Không thể ${actionText} tài khoản này.`)
      );
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Thanh tiêu đề & nút mở form tạo */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Quản lý tài khoản
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Theo dõi tài khoản, tạo nhanh tài khoản Khách hàng / Nhà cung ứng và khóa khi cần.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setCreateError("");
          }}
          className="bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
        >
          {showCreateForm ? "Đóng form tạo" : "+ Tạo tài khoản"}
        </button>
      </div>

      {/* Form tạo tài khoản */}
      {showCreateForm && (
        <form
          onSubmit={handleCreateAccount}
          className="bg-white border border-emerald-200 rounded-xl p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">
              Tạo tài khoản mới
            </h3>
            <span className="text-xs text-slate-500">
              Chỉ cho phép vai trò Khách hàng hoặc Nhà cung ứng
            </span>
          </div>

          {createError && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-3 py-2">
              {createError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Username *
              </label>
              <input
                type="text"
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="supplier_new"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Mật khẩu tạm * (≥ 6 ký tự)
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Vai trò *
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as CreatableRole)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="ROLE_SUPPLIER">Nhà cung ứng</option>
                <option value="ROLE_CUSTOMER">Khách hàng</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Tên hiển thị (tùy chọn)
              </label>
              <input
                type="text"
                value={newFullName}
                onChange={(e) => setNewFullName(e.target.value)}
                maxLength={120}
                placeholder="Xưởng ABC"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Email (tùy chọn)
              </label>
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                maxLength={255}
                placeholder="xuongabc@example.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                resetCreateForm();
                setShowCreateForm(false);
              }}
              className="px-4 py-2 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white cursor-pointer"
            >
              {creating ? "Đang tạo..." : "Xác nhận tạo"}
            </button>
          </div>
        </form>
      )}

      {/* Thông báo thao tác */}
      {actionMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm rounded-lg px-4 py-2.5">
          {actionMsg}
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-2.5">
          {error}
        </div>
      )}

      {/* Thanh bộ lọc */}
      <form
        onSubmit={handleFilterSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          value={keywordInput}
          onChange={(e) => setKeywordInput(e.target.value)}
          placeholder="Tìm theo username, tên hiển thị hoặc email..."
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as AccountRole | "")}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="">Tất cả vai trò</option>
          <option value="ROLE_ADMIN">Hệ thống</option>
          <option value="ROLE_SUPPLIER">Nhà cung ứng</option>
          <option value="ROLE_CUSTOMER">Khách hàng</option>
        </select>

        <select
          value={enabledFilter}
          onChange={(e) =>
            setEnabledFilter(e.target.value as "all" | "true" | "false")
          }
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <option value="all">Mọi trạng thái</option>
          <option value="true">Đang hoạt động</option>
          <option value="false">Đã khóa</option>
        </select>

        <button
          type="submit"
          className="bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors cursor-pointer"
        >
          Tìm
        </button>
      </form>

      {/* Bảng danh sách tài khoản */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Tài khoản</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Vai trò</th>
              <th className="px-4 py-3">Trạng thái</th>
              <th className="px-4 py-3">Ngày tạo</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Đang tải danh sách tài khoản...
                </td>
              </tr>
            ) : accounts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Không có tài khoản nào khớp bộ lọc.
                </td>
              </tr>
            ) : (
              accounts.map((acc) => {
                const isSystem = acc.role === "ROLE_ADMIN";
                const isSelf = acc.username === currentUsername;
                const lockedAction = isSystem || isSelf;

                return (
                  <tr key={acc.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">#{acc.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {acc.username}
                      </div>
                      <div className="text-xs text-slate-500">
                        {acc.fullName || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {acc.email || (
                        <span className="text-slate-400 italic">
                          Chưa có email
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                          ROLE_BADGE_CLASSES[acc.role]
                        }`}
                      >
                        {ROLE_LABELS[acc.role]}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                          acc.enabled
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}
                      >
                        {acc.enabled ? "Hoạt động" : "Đã khóa"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                      {formatDateTime(acc.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {lockedAction ? (
                        <span className="text-xs text-slate-400 italic">
                          {isSystem ? "Tài khoản gốc" : "Đang đăng nhập"}
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={updatingId === acc.id}
                          onClick={() => handleToggleStatus(acc)}
                          className={`text-xs font-semibold px-3 py-1.5 rounded-lg border transition-colors cursor-pointer disabled:opacity-50 ${
                            acc.enabled
                              ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          }`}
                        >
                          {updatingId === acc.id
                            ? "Đang xử lý..."
                            : acc.enabled
                              ? "Khóa"
                              : "Mở khóa"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}