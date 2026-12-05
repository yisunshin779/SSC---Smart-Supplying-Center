import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getSupplierOrders, completeOrder } from "../services/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Factory,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
  RefreshCw,
  PackageCheck,
  Wallet,
} from "lucide-react";

export default function SupplierDashboard() {
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [completingId, setCompletingId] = useState<number | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error" | ""; text: string }>({
    type: "",
    text: "",
  });

  const navigate = useNavigate();
  const username = localStorage.getItem("username") || "Nhà cung ứng";

  const fetchOrders = useCallback(async () => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");

    if (!token) {
      navigate("/login");
      return;
    }

    if (role !== "ROLE_SUPPLIER") {
      setIsLoading(false);
      setMessage({
        type: "error",
        text: "⚠️ Khu vực này chỉ dành cho tài khoản Nhà cung ứng (ROLE_SUPPLIER).",
      });
      return;
    }

    setIsLoading(true);
    try {
      const res: any = await getSupplierOrders();
      const data = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
      setOrders(data);
    } catch (error: any) {
      console.error("Lỗi tải danh sách đơn sản xuất:", error);
      setMessage({
        type: "error",
        text: "❌ Không thể tải danh sách lệnh sản xuất của xưởng.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleCompleteProduction = async (orderId: number) => {
    setCompletingId(orderId);
    setMessage({ type: "", text: "" });

    try {
      await completeOrder(orderId);
      setMessage({
        type: "success",
        text: `✅ Đã xác nhận hoàn tất sản xuất cho đơn hàng #${orderId} và cập nhật tồn kho xưởng!`,
      });
      await fetchOrders();
    } catch (error: any) {
      const serverMsg =
        typeof error?.response?.data === "string"
          ? error.response.data
          : "Không thể cập nhật trạng thái đơn hàng.";
      setMessage({ type: "error", text: `❌ ${serverMsg}` });
    } finally {
      setCompletingId(null);
    }
  };

  // Thống kê nhanh cho xưởng
  const supplierDisplayName =
    orders.length > 0 && orders[0].supplierName ? orders[0].supplierName : username;
  const inProductionCount = orders.filter((o) => o.status !== "COMPLETED").length;
  const completedCount = orders.filter((o) => o.status === "COMPLETED").length;
  const totalRevenue = orders.reduce((sum, o) => sum + (Number(o.totalCost) || 0), 0);

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      {/* Header Cổng Nhà cung ứng */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Cổng Điều phối Sản xuất — {supplierDisplayName}
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Tiếp nhận lệnh gia công C2M được định tuyến tự động và xác nhận bàn giao lô hàng
          </p>
        </div>
        <div className="flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 px-4 py-2 rounded-full font-medium self-start">
          <Factory className="h-5 w-5" />
          <span>Xưởng Gia Công</span>
        </div>
      </div>

      {/* Thẻ chỉ số tổng quan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="border-slate-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Đang gia công</p>
              <p className="text-3xl font-bold text-amber-600 mt-1">{inProductionCount}</p>
            </div>
            <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
              <Clock className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Đã hoàn tất bàn giao</p>
              <p className="text-3xl font-bold text-emerald-600 mt-1">{completedCount}</p>
            </div>
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
              <PackageCheck className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-6 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Tổng giá trị đơn hàng</p>
              <p className="text-2xl font-bold text-blue-700 mt-1">
                {totalRevenue.toLocaleString("vi-VN")} ₫
              </p>
            </div>
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <Wallet className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Thông báo thao tác */}
      {message.text && (
        <div
          className={`mb-6 p-4 rounded-xl flex items-center gap-3 font-medium ${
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

      {/* Bảng danh sách lệnh sản xuất */}
      <Card className="bg-white border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <CardTitle className="text-xl text-slate-800">Danh sách Lệnh Sản xuất</CardTitle>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={fetchOrders}
            className="gap-2 text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </Button>
        </CardHeader>

        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex items-center justify-center py-12 text-slate-500 gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              <span>Đang tải lệnh sản xuất...</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              Xưởng của bạn hiện chưa có lệnh sản xuất nào được phân bổ.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Mã đơn</th>
                    <th className="px-4 py-3">Thiết bị gia công</th>
                    <th className="px-4 py-3 text-right">Số lượng</th>
                    <th className="px-4 py-3 text-right">Doanh thu lô</th>
                    <th className="px-4 py-3">Hạn cam kết</th>
                    <th className="px-4 py-3">Trạng thái</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => {
                    const isCompleted = order.status === "COMPLETED";
                    return (
                      <tr key={order.orderId} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          #{order.orderId}
                        </td>
                        <td className="px-4 py-4">
                          <div className="font-semibold text-slate-800">{order.templateName}</div>
                          <div className="text-xs text-slate-500">
                            {order.category} • SKU-{order.skuId}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-slate-800">
                          {order.quantity}
                        </td>
                        <td className="px-4 py-4 text-right font-semibold text-blue-700">
                          {(Number(order.totalCost) || 0).toLocaleString("vi-VN")} ₫
                        </td>
                        <td className="px-4 py-4 text-slate-600">
                          {order.leadTimeDays != null ? `${order.leadTimeDays} ngày` : "—"}
                        </td>
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isCompleted
                                ? "bg-emerald-100 text-emerald-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {isCompleted ? "Hoàn tất sản xuất" : "Đang sản xuất"}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right">
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                              <CheckCircle2 className="h-4 w-4" /> Đã bàn giao
                            </span>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              disabled={completingId === order.orderId}
                              onClick={() => handleCompleteProduction(order.orderId)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                            >
                              {completingId === order.orderId ? (
                                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                              ) : (
                                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                              )}
                              Hoàn tất sản xuất
                            </Button>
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
    </div>
  );
}