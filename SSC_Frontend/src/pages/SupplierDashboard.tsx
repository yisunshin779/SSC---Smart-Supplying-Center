import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  getSupplierOrders,
  startSupplierOrderItem,
  completeSupplierOrderItem,
  rejectSupplierOrderItem,
  getApiErrorMessage,
} from "../services/api";
import type { OrderItemResponseDTO, OrderStatus } from "../types/ssc";
import SupplierCatalogTab from "../components/SupplierCatalogTab";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Factory,
  CheckCircle2,
  Clock,
  Cog,
  Play,
  XCircle,
  Loader2,
  AlertCircle,
  RefreshCw,
  PackageCheck,
  Wallet,
  Layers,
  ClipboardList,
} from "lucide-react";

type StatusFilter = "ALL" | OrderStatus;
type ActionType = "start" | "complete" | "reject";
type DashboardTab = "orders" | "catalog";

const STATUS_BADGE: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: {
    label: "Chờ xác nhận",
    className: "bg-amber-100 text-amber-800 border border-amber-200",
  },
  IN_PRODUCTION: {
    label: "Đang sản xuất",
    className: "bg-blue-100 text-blue-800 border border-blue-200",
  },
  COMPLETED: {
    label: "Hoàn tất",
    className: "bg-emerald-100 text-emerald-800 border border-emerald-200",
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-slate-100 text-slate-600 border border-slate-200",
  },
};

const formatCurrency = (value?: number | null) =>
  `${(Number(value) || 0).toLocaleString("vi-VN")} ₫`;

const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString("vi-VN");
};

function StatusBadge({ status }: { status: OrderStatus }) {
  const info = STATUS_BADGE[status] ?? {
    label: status,
    className: "bg-slate-100 text-slate-700 border border-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${info.className}`}
    >
      {info.label}
    </span>
  );
}

export default function SupplierDashboard() {
  const [items, setItems] = useState<OrderItemResponseDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [activeAction, setActiveAction] = useState<{
    itemId: number;
    action: ActionType;
  } | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | ""; text: string }>({
    type: "",
    text: "",
  });

  const [activeTab, setActiveTab] = useState<DashboardTab>("orders");
  const [catalogSupplierName, setCatalogSupplierName] = useState<string>("");

  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");
  const username = localStorage.getItem("username") || "Nhà cung ứng";
  const isSupplier = Boolean(token && role === "ROLE_SUPPLIER");

  const fetchOrders = useCallback(async () => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");

    if (!currentToken) {
      navigate("/login");
      return;
    }

    if (currentRole !== "ROLE_SUPPLIER") {
      setIsLoading(false);
      setMessage({
        type: "error",
        text: "Khu vực này chỉ dành cho tài khoản Nhà cung ứng (ROLE_SUPPLIER).",
      });
      return;
    }

    setIsLoading(true);
    try {
      const res = await getSupplierOrders();
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Lỗi tải danh sách lệnh sản xuất:", error);
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể tải danh sách lệnh sản xuất của xưởng."),
      });
    } finally {
      setIsLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const runItemAction = async (
    item: OrderItemResponseDTO,
    action: ActionType,
    apiCall: (itemId: number) => Promise<unknown>,
    successText: string,
    errorFallback: string
  ) => {
    setActiveAction({ itemId: item.itemId, action });
    setMessage({ type: "", text: "" });

    try {
      await apiCall(item.itemId);
      setMessage({ type: "success", text: successText });
      await fetchOrders();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, errorFallback),
      });
      // Nếu trạng thái vừa thay đổi phía khác (vd. khách đã hủy), tải lại bảng cho khớp DB
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        await fetchOrders();
      }
    } finally {
      setActiveAction(null);
    }
  };

  const handleStartProduction = (item: OrderItemResponseDTO) => {
    runItemAction(
      item,
      "start",
      startSupplierOrderItem,
      `Đã tiếp nhận gia công mục #${item.itemId} (Đơn #${item.orderId}).`,
      "Không thể tiếp nhận lệnh sản xuất."
    );
  };

  const handleCompleteProduction = (item: OrderItemResponseDTO) => {
    runItemAction(
      item,
      "complete",
      completeSupplierOrderItem,
      `Đã xác nhận hoàn tất mục #${item.itemId} (Đơn #${item.orderId}) và trừ tồn kho đang sản xuất.`,
      "Không thể xác nhận hoàn tất mục hàng."
    );
  };

  const handleRejectItem = (item: OrderItemResponseDTO) => {
    const confirmed = window.confirm(
      `Từ chối mục #${item.itemId} (${item.templateName ?? `Mẫu #${item.templateId}`} × ${item.quantity}) và hoàn lại tồn kho khả dụng cho xưởng?`
    );
    if (!confirmed) return;

    runItemAction(
      item,
      "reject",
      rejectSupplierOrderItem,
      `Đã từ chối mục #${item.itemId} (Đơn #${item.orderId}) và hoàn lại tồn kho khả dụng.`,
      "Không thể từ chối mục hàng."
    );
  };

  // Thống kê nhanh theo từng trạng thái (không cộng doanh thu của mục đã hủy)
  const supplierDisplayName =
    items.find((item) => item.supplierName)?.supplierName ??
    (catalogSupplierName || username);
  const pendingCount = items.filter((item) => item.itemStatus === "PENDING").length;
  const inProductionCount = items.filter((item) => item.itemStatus === "IN_PRODUCTION").length;
  const completedCount = items.filter((item) => item.itemStatus === "COMPLETED").length;
  const cancelledCount = items.filter((item) => item.itemStatus === "CANCELLED").length;
  const openOrdersCount = pendingCount + inProductionCount;
  const activeRevenue = items
    .filter((item) => item.itemStatus !== "CANCELLED")
    .reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);

  const filteredItems =
    statusFilter === "ALL"
      ? items
      : items.filter((item) => item.itemStatus === statusFilter);

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "ALL", label: "Tất cả", count: items.length },
    { key: "PENDING", label: "Chờ xác nhận", count: pendingCount },
    { key: "IN_PRODUCTION", label: "Đang sản xuất", count: inProductionCount },
    { key: "COMPLETED", label: "Hoàn tất", count: completedCount },
    { key: "CANCELLED", label: "Đã hủy", count: cancelledCount },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      {/* Header Cổng Nhà cung ứng */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Cổng Điều phối Sản xuất — {supplierDisplayName}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Xác nhận tiếp nhận/bàn giao lệnh gia công C2M và tự quản lý danh mục sản phẩm, tồn kho xưởng
          </p>
        </div>
        <div className="flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2 rounded-full font-medium self-start">
          <Factory className="h-5 w-5" />
          <span>Xưởng Gia Công</span>
        </div>
      </div>

      {/* Thanh chuyển 2 tab */}
      <div className="flex flex-wrap items-center gap-2 mb-6 border-b border-slate-200 pb-3">
        <Button
          type="button"
          variant={activeTab === "orders" ? "default" : "outline"}
          onClick={() => setActiveTab("orders")}
          className={
            activeTab === "orders"
              ? "bg-slate-900 hover:bg-slate-800 text-white gap-2 cursor-pointer"
              : "text-slate-600 gap-2 cursor-pointer"
          }
        >
          <ClipboardList className="h-4 w-4" />
          <span>Lệnh sản xuất</span>
          {openOrdersCount > 0 && (
            <span
              className={`ml-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                activeTab === "orders"
                  ? "bg-amber-500/20 text-amber-200"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {openOrdersCount}
            </span>
          )}
        </Button>

        <Button
          type="button"
          variant={activeTab === "catalog" ? "default" : "outline"}
          onClick={() => setActiveTab("catalog")}
          className={
            activeTab === "catalog"
              ? "bg-slate-900 hover:bg-slate-800 text-white gap-2 cursor-pointer"
              : "text-slate-600 gap-2 cursor-pointer"
          }
        >
          <Layers className="h-4 w-4" />
          <span>Sản phẩm & Kho của tôi</span>
        </Button>
      </div>

      {activeTab === "orders" ? (
        <>
          {/* Thẻ chỉ số tổng quan */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Chờ xác nhận</p>
                  <p className="text-3xl font-bold text-amber-600 mt-1">{pendingCount}</p>
                </div>
                <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
                  <Clock className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Đang gia công</p>
                  <p className="text-3xl font-bold text-blue-600 mt-1">{inProductionCount}</p>
                </div>
                <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
                  <Cog className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-500">Đã hoàn tất</p>
                  <p className="text-3xl font-bold text-emerald-600 mt-1">{completedCount}</p>
                </div>
                <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
                  <PackageCheck className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-500">Doanh thu hiệu lực</p>
                  <p className="text-xl font-bold text-indigo-700 mt-1 truncate">
                    {formatCurrency(activeRevenue)}
                  </p>
                  {cancelledCount > 0 && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      Không tính {cancelledCount} mục đã hủy
                    </p>
                  )}
                </div>
                <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl shrink-0">
                  <Wallet className="h-6 w-6" />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Thông báo thao tác */}
          {message.text && (
            <div
              className={`mb-6 p-4 rounded-xl flex items-center gap-3 font-medium text-sm ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertCircle className="h-5 w-5 shrink-0" />
              )}
              <span>{message.text}</span>
            </div>
          )}

          {/* Bảng danh sách mục lệnh sản xuất */}
          <Card className="bg-white border-slate-200 shadow-sm">
            <CardHeader className="flex flex-col gap-4 border-b border-slate-100 pb-4">
              <div className="flex flex-row items-center justify-between gap-3">
                <CardTitle className="text-xl text-slate-800">Danh sách Lệnh Sản xuất</CardTitle>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isLoading || activeAction !== null}
                  onClick={fetchOrders}
                  className="gap-2 text-slate-700 cursor-pointer"
                >
                  <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                  <span>Làm mới</span>
                </Button>
              </div>

              {/* Tab lọc nhanh theo trạng thái */}
              <div className="flex flex-wrap items-center gap-2">
                {filterTabs.map((tab) => {
                  const isActive = statusFilter === tab.key;
                  return (
                    <Button
                      key={tab.key}
                      type="button"
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      onClick={() => setStatusFilter(tab.key)}
                      className={
                        isActive
                          ? "bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
                          : "text-slate-600 cursor-pointer"
                      }
                    >
                      {tab.label} ({tab.count})
                    </Button>
                  );
                })}
              </div>
            </CardHeader>

            <CardContent className="pt-6">
              {isLoading ? (
                <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
                  <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
                  <span>Đang tải lệnh sản xuất...</span>
                </div>
              ) : items.length === 0 ? (
                <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                  Xưởng của bạn hiện chưa có mục lệnh sản xuất nào được phân bổ.
                </div>
              ) : filteredItems.length === 0 ? (
                <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  Không có mục lệnh sản xuất nào ở trạng thái đang lọc.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Mã mục / Đơn</th>
                        <th className="px-4 py-3">Thiết bị gia công</th>
                        <th className="px-4 py-3 text-right">Số lượng</th>
                        <th className="px-4 py-3 text-right">Giá trị lô</th>
                        <th className="px-4 py-3">Hạn giao</th>
                        <th className="px-4 py-3">Trạng thái</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredItems.map((item) => {
                        const isCancelled = item.itemStatus === "CANCELLED";
                        const isRowBusy = activeAction?.itemId === item.itemId;
                        const isStarting = isRowBusy && activeAction?.action === "start";
                        const isCompleting = isRowBusy && activeAction?.action === "complete";
                        const isRejecting = isRowBusy && activeAction?.action === "reject";

                        return (
                          <tr
                            key={item.itemId}
                            className={
                              isCancelled
                                ? "bg-slate-50/60 text-slate-400"
                                : "hover:bg-slate-50/70 transition-colors"
                            }
                          >
                            <td className="px-4 py-4">
                              <div
                                className={`font-semibold ${
                                  isCancelled ? "text-slate-500" : "text-slate-900"
                                }`}
                              >
                                #{item.itemId}
                              </div>
                              <div className="text-xs text-slate-500">
                                Đơn #{item.orderId}
                                {item.customerUsername ? ` • ${item.customerUsername}` : ""}
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <div
                                className={`font-semibold ${
                                  isCancelled ? "line-through text-slate-400" : "text-slate-800"
                                }`}
                              >
                                {item.templateName ?? `Mẫu #${item.templateId}`}
                              </div>
                              <div className="text-xs text-slate-500">
                                {item.category ?? "—"} • SKU-{item.skuId}
                              </div>
                            </td>
                            <td className="px-4 py-4 text-right font-semibold">
                              {item.quantity}
                            </td>
                            <td className="px-4 py-4 text-right">
                              <div
                                className={`font-semibold ${
                                  isCancelled ? "line-through text-slate-400" : "text-blue-700"
                                }`}
                              >
                                {formatCurrency(item.subtotal)}
                              </div>
                              <div className="text-xs text-slate-500">
                                {formatCurrency(item.unitCost)} / đv
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <div className={isCancelled ? "text-slate-400" : "text-slate-700"}>
                                {item.leadTimeDays ?? "—"} / {item.maxLeadTimeDays} ngày
                              </div>
                              <div className="text-xs text-slate-400">
                                {formatDateTime(item.updatedAt)}
                              </div>
                            </td>
                            <td className="px-4 py-4">
                              <StatusBadge status={item.itemStatus} />
                            </td>
                            <td className="px-4 py-4 text-right">
                              {item.itemStatus === "PENDING" && (
                                <div className="inline-flex items-center justify-end gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={isRowBusy}
                                    onClick={() => handleStartProduction(item)}
                                    className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                                  >
                                    {isStarting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                    ) : (
                                      <Play className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                    Nhận gia công
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isRowBusy}
                                    onClick={() => handleRejectItem(item)}
                                    className="text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                                  >
                                    {isRejecting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                    ) : (
                                      <XCircle className="h-3.5 w-3.5 mr-1.5" />
                                    )}
                                    Từ chối
                                  </Button>
                                </div>
                              )}

                              {item.itemStatus === "IN_PRODUCTION" && (
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={isRowBusy}
                                  onClick={() => handleCompleteProduction(item)}
                                  className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                                >
                                  {isCompleting ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                  ) : (
                                    <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
                                  )}
                                  Hoàn tất sản xuất
                                </Button>
                              )}

                              {item.itemStatus === "COMPLETED" && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                                  <CheckCircle2 className="h-4 w-4" /> Đã bàn giao
                                </span>
                              )}

                              {item.itemStatus === "CANCELLED" && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                                  <XCircle className="h-4 w-4" /> Đã hoàn kho
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : isSupplier ? (
        <SupplierCatalogTab onSupplierNameResolved={setCatalogSupplierName} />
      ) : (
        <div className="rounded-xl bg-red-50 border border-red-200 p-6 text-sm text-red-700 font-medium">
          Khu vực này chỉ dành cho tài khoản Nhà cung ứng (ROLE_SUPPLIER).
        </div>
      )}
    </div>
  );
}