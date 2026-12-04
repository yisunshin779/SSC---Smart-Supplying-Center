import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { getAvailableProducts, placeOrder, getMyOrders } from "../services/api";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Package,
  Clock,
  ShoppingCart,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Check,
  ClipboardList,
  RefreshCw,
} from "lucide-react";

export default function CustomerStorefront() {
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<any>(null);

  // Các tham số cấu hình đơn hàng của Khách hàng
  const [quantity, setQuantity] = useState<number>(100);
  const [maxLeadTime, setMaxLeadTime] = useState<number>(15);

  // Trạng thái giao diện đặt hàng
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState<string>("");
  const [isOrdering, setIsOrdering] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Trạng thái danh sách đơn hàng của khách hàng
  const [myOrders, setMyOrders] = useState<any[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const navigate = useNavigate();

  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");
  const isCustomer = Boolean(token && role === "ROLE_CUSTOMER");

  // Hàm tải lịch sử đơn hàng cá nhân từ JWT hiện tại
  const fetchMyOrders = useCallback(async () => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");
    if (!currentToken || currentRole !== "ROLE_CUSTOMER") {
      setMyOrders([]);
      return;
    }

    setIsLoadingOrders(true);
    try {
      const res: any = await getMyOrders();
      const orderList = Array.isArray(res?.data)
        ? res.data
        : Array.isArray(res)
        ? res
        : [];
      setMyOrders(orderList);
    } catch (error) {
      console.error("Lỗi tải lịch sử đơn hàng:", error);
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    getAvailableProducts()
      .then((res: any) => {
        setProducts(res.data || []);
        setLoadError("");
      })
      .catch((error) => {
        console.error("Lỗi tải danh mục sản phẩm:", error);
        const status = error?.response?.status;
        if (status === 403 || status === 401) {
          setLoadError(
            "API danh mục sản phẩm đang bị khóa quyền truy cập (403). Hãy mở HttpMethod.GET trong SecurityConfig."
          );
        } else {
          setLoadError("Không thể kết nối tới máy chủ để tải danh mục thiết bị.");
        }
      })
      .finally(() => {
        setIsLoadingProducts(false);
      });
  }, []);

  useEffect(() => {
    fetchMyOrders();
  }, [fetchMyOrders]);

  const handleSelectProduct = (product: any) => {
    setSelectedProduct(product);
    setMessage({ type: "", text: "" }); // Xóa thông báo của lần đặt trước
  };

  const handlePlaceOrder = async () => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");

    // 1. Chưa đăng nhập -> đẩy về trang Login
    if (!currentToken) {
      navigate("/login");
      return;
    }

    // 2. Sai vai trò -> chặn ngay trên UI
    if (currentRole !== "ROLE_CUSTOMER") {
      setMessage({
        type: "error",
        text: "⚠️ Chỉ tài khoản Khách hàng (ROLE_CUSTOMER) mới có quyền gửi yêu cầu sản xuất.",
      });
      return;
    }

    // 3. Kiểm tra dữ liệu hợp lệ
    if (!quantity || quantity < 1) {
      setMessage({
        type: "error",
        text: "⚠️ Số lượng yêu cầu tối thiểu phải là 1 đơn vị.",
      });
      return;
    }

    setIsOrdering(true);
    setMessage({ type: "info", text: "Hệ thống SSC đang tìm xưởng gia công tối ưu nhất..." });

    try {
      const orderRes: any = await placeOrder(
        selectedProduct.templateId,
        quantity,
        maxLeadTime
      );
      const createdOrder = orderRes?.data ?? orderRes;
      const orderCode = createdOrder?.orderId ? ` (Mã đơn #${createdOrder.orderId})` : "";

      setMessage({
        type: "success",
        text: `🎉 Đặt hàng thành công${orderCode}! Thuật toán đã chốt xưởng và bắt đầu gia công.`,
      });

      // Cập nhật lại bảng Lịch sử Đơn hàng ngay lập tức
      await fetchMyOrders();
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        setMessage({
          type: "error",
          text: "⚠️ Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.",
        });
      } else {
        const serverError =
          typeof error?.response?.data === "string"
            ? error.response.data
            : "Rất tiếc, hiện không có xưởng nào đáp ứng được cấu hình và thời gian này.";
        setMessage({ type: "error", text: `❌ ${serverError}` });
      }
    } finally {
      setIsOrdering(false);
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-blue-800 tracking-tight">
            SSC - Hệ thống cung ứng thông minh các Thiết bị Điện tử
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Chọn mẫu thiết bị và cấu hình thông số để hệ thống tự động định tuyến xưởng gia công
          </p>
        </div>
        <div className="flex items-center gap-2 text-blue-600 bg-blue-50 px-4 py-2 rounded-full font-medium self-start">
          <ShoppingCart className="h-5 w-5" />
          <span>Cổng Khách Hàng</span>
        </div>
      </div>

      {isLoadingProducts ? (
        <div className="flex flex-col items-center justify-center py-20 text-blue-600">
          <Loader2 className="h-10 w-10 animate-spin mb-4" />
          <p className="font-medium text-lg">Đang tải danh mục thiết bị từ cơ sở dữ liệu...</p>
        </div>
      ) : loadError ? (
        <div className="p-5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{loadError}</span>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
          Hiện chưa có mẫu thiết bị nào trong cơ sở dữ liệu.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {products.map((p) => {
            const isSelected = selectedProduct?.templateId === p.templateId;
            return (
              <Card
                key={p.templateId}
                className={`cursor-pointer transition-all duration-200 hover:shadow-lg ${
                  isSelected
                    ? "border-blue-600 ring-2 ring-blue-200 bg-blue-50/20"
                    : "border-slate-200 hover:border-blue-400"
                }`}
                onClick={() => handleSelectProduct(p)}
              >
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {p.category}
                    </span>
                    {isSelected && (
                      <span className="p-1 bg-blue-600 text-white rounded-full">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="p-3 bg-blue-100 rounded-lg text-blue-700 shrink-0">
                      <Package className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-lg text-slate-800">{p.templateName}</CardTitle>
                  </div>
                  {p.baseSpecs && (
                    <p className="text-sm text-slate-500 mt-3 leading-relaxed">{p.baseSpecs}</p>
                  )}
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      {selectedProduct && (
        <Card className="bg-white shadow-xl border-blue-100 border-t-4 border-t-blue-600 animate-in fade-in slide-in-from-bottom-4 mb-10">
          <CardContent className="p-8">
            <h2 className="text-2xl font-bold text-slate-800 mb-6 flex items-center gap-2">
              Bảng cấu hình gia công:{" "}
              <span className="text-blue-700">{selectedProduct.templateName}</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <Package className="h-4 w-4" /> Số lượng yêu cầu (Đơn vị)
                </label>
                <Input
                  type="number"
                  min="1"
                  className="h-12 text-lg font-medium focus-visible:ring-blue-500"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                />
              </div>

              <div className="space-y-3">
                <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <Clock className="h-4 w-4" /> Giới hạn giao hàng (Ngày)
                </label>
                <div className="flex gap-3">
                  {[7, 15, 30].map((days) => (
                    <Button
                      key={days}
                      type="button"
                      variant={maxLeadTime === days ? "default" : "outline"}
                      className={
                        maxLeadTime === days
                          ? "bg-blue-600 h-12 flex-1"
                          : "h-12 flex-1 text-slate-600"
                      }
                      onClick={() => setMaxLeadTime(days)}
                    >
                      {days} ngày
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <Button
              size="lg"
              disabled={isOrdering}
              onClick={handlePlaceOrder}
              className="w-full bg-blue-600 hover:bg-blue-700 text-lg h-14 rounded-xl shadow-md transition-all cursor-pointer"
            >
              {isOrdering ? (
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              ) : (
                <ShoppingCart className="mr-2 h-5 w-5" />
              )}
              {isOrdering ? "Hệ thống đang xử lý..." : "Xác nhận Yêu cầu Sản xuất"}
            </Button>

            {message.text && (
              <div
                className={`mt-6 p-4 rounded-lg flex items-center gap-3 font-medium ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : message.type === "error"
                    ? "bg-red-50 text-red-700 border border-red-200"
                    : "bg-blue-50 text-blue-700 border border-blue-200"
                }`}
              >
                {message.type === "success" && <CheckCircle2 className="h-5 w-5 shrink-0" />}
                {message.type === "error" && <AlertCircle className="h-5 w-5 shrink-0" />}
                {message.type === "info" && <Loader2 className="h-5 w-5 animate-spin shrink-0" />}
                {message.text}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Bảng theo dõi lịch sử đơn hàng của khách hàng */}
      <Card className="bg-white border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-xl text-slate-800">Lịch sử Đơn hàng của tôi</CardTitle>
              <p className="text-sm text-slate-500 mt-0.5">
                Theo dõi các lô thiết bị đã định tuyến tới xưởng sản xuất
              </p>
            </div>
          </div>

          {isCustomer && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoadingOrders}
              onClick={fetchMyOrders}
              className="gap-2 text-slate-700 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingOrders ? "animate-spin" : ""}`} />
              <span>Làm mới</span>
            </Button>
          )}
        </CardHeader>

        <CardContent className="pt-6">
          {!isCustomer ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-sm text-slate-600">
              Bạn đang xem ở chế độ khách vãng lai. Hãy đăng nhập bằng tài khoản{" "}
              <span className="font-semibold text-blue-700">Khách hàng (ROLE_CUSTOMER)</span> để đặt
              hàng và theo dõi tiến độ sản xuất.
            </div>
          ) : isLoadingOrders && myOrders.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-slate-500 gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Đang tải danh sách đơn hàng...</span>
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
              Bạn chưa có đơn đặt sản xuất nào. Hãy chọn một mẫu thiết bị phía trên để bắt đầu.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
  <thead>
    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
      <th className="px-4 py-3">Mã đơn</th>
      <th className="px-4 py-3">Thiết bị đặt sản xuất</th>
      <th className="px-4 py-3">Xưởng gia công</th>
      <th className="px-4 py-3 text-right">Số lượng</th>
      <th className="px-4 py-3 text-right">Tổng chi phí</th>
      <th className="px-4 py-3">Trạng thái</th>
    </tr>
  </thead>
  <tbody className="divide-y divide-slate-100">
    {myOrders.map((order) => (
      <tr key={order.orderId} className="hover:bg-slate-50/70 transition-colors">
        <td className="px-4 py-3.5 font-semibold text-slate-900">
          #{order.orderId}
        </td>
        <td className="px-4 py-3.5">
          <div className="font-semibold text-slate-800">{order.templateName}</div>
          <div className="text-xs text-slate-500">{order.category}</div>
        </td>
        <td className="px-4 py-3.5">
          <div className="font-medium text-slate-700">{order.supplierName}</div>
          {order.leadTimeDays != null && (
            <div className="text-xs text-slate-500">
              Cam kết giao: {order.leadTimeDays} ngày
            </div>
          )}
        </td>
        <td className="px-4 py-3.5 text-right font-medium text-slate-800">
          {order.quantity}
        </td>
        <td className="px-4 py-3.5 text-right font-semibold text-blue-700">
          {(Number(order.totalCost) || 0).toLocaleString("vi-VN")} ₫
        </td>
        <td className="px-4 py-3.5">
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              order.status === "COMPLETED"
                ? "bg-emerald-100 text-emerald-700"
                : "bg-amber-100 text-amber-700"
            }`}
          >
            {order.status === "COMPLETED" ? "Hoàn tất sản xuất" : "Đang sản xuất"}
          </span>
        </td>
      </tr>
    ))}
  </tbody>
</table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}