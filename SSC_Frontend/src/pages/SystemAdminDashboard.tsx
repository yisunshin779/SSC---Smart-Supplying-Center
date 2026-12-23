import { useState, useEffect, useCallback } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import {
  getAvailableProducts,
  getAllAdminOrders,
  cancelAdminOrderItem,
  getAllAdminSkus,
  createProductTemplate,
  createSupplierSku,
  restockSupplierSku,
  getApiErrorMessage,
} from "../services/api";
import type {
  OrderItemResponseDTO,
  OrderResponseDTO,
  OrderStatus,
  ProductTemplate,
  SupplierSKU,
} from "../types/ssc";
import AdminAccountsTab from "../components/AdminAccountsTab";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ShieldCheck,
  PackagePlus,
  Factory,
  ClipboardList,
  RefreshCw,
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  Wallet,
  XCircle,
  LayoutDashboard,
  Users,
} from "lucide-react";

type StatusFilter = "ALL" | OrderStatus;
type DashboardTab = "OPERATIONS" | "ACCOUNTS";

const SUPPLIER_ACCOUNTS = [
  { username: "supplier_bacninh", name: "Xưởng CNC Bắc Ninh" },
  { username: "supplier_hcm", name: "Tổ hợp Điện tử Thủ Đức" },
  { username: "supplier_danang", name: "Xưởng Mạch nhúng Đà Nẵng" },
  { username: "supplier_haiphong", name: "Xưởng Lắp ráp Hải Phòng" },
  { username: "supplier_binhduong", name: "Nhà máy Linh kiện Bình Dương" },
  { username: "supplier_dongnai", name: "Tổ hợp Cơ điện tử Đồng Nai" },
  { username: "supplier_thainguyen", name: "Xưởng Công nghệ cao Thái Nguyên" },
  { username: "supplier_vinhphuc", name: "Xưởng Gia công Chính xác Vĩnh Phúc" },
  { username: "supplier_haiduong", name: "Nhà máy Thiết bị số Hải Dương" },
  { username: "supplier_cantho", name: "Trung tâm Phần cứng Cần Thơ" },
];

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

export default function SystemAdminDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("OPERATIONS");

  const [products, setProducts] = useState<ProductTemplate[]>([]);
  const [skus, setSkus] = useState<SupplierSKU[]>([]);
  const [orders, setOrders] = useState<OrderResponseDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [restockingId, setRestockingId] = useState<number | null>(null);
  const [cancellingItemId, setCancellingItemId] = useState<number | null>(null);

  const [message, setMessage] = useState<{ type: "success" | "error" | ""; text: string }>({
    type: "",
    text: "",
  });

  // Form 1: Tạo mẫu thiết bị mới
  const [templateName, setTemplateName] = useState("");
  const [category, setCategory] = useState("Laptop");
  const [baseSpecs, setBaseSpecs] = useState("");
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Form 2: Đăng ký cấu hình xưởng mới
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | "">("");
  const [selectedSupplierUser, setSelectedSupplierUser] = useState("supplier_bacninh");
  const [baseCost, setBaseCost] = useState<number>(15000000);
  const [availableStock, setAvailableStock] = useState<number>(50);
  const [leadTimeDays, setLeadTimeDays] = useState<number>(10);
  const [isCreatingSku, setIsCreatingSku] = useState(false);

  const fetchAllData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prodRes, skuRes, orderRes] = await Promise.all([
        getAvailableProducts(),
        getAllAdminSkus(),
        getAllAdminOrders(),
      ]);

      const prodList = Array.isArray(prodRes.data) ? prodRes.data : [];
      setProducts(prodList);
      setSkus(Array.isArray(skuRes.data) ? skuRes.data : []);
      setOrders(Array.isArray(orderRes.data) ? orderRes.data : []);

      // Functional update để không phải đưa selectedTemplateId vào deps (tránh gọi API lặp 2 lần)
      setSelectedTemplateId((prev) =>
        prev === "" && prodList.length > 0 ? prodList[0].templateId : prev
      );
    } catch (error) {
      console.error("Lỗi tải dữ liệu quản trị:", error);
      setMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Không thể tải dữ liệu điều hành. Vui lòng kiểm tra quyền ROLE_ADMIN."
        ),
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleCreateProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = templateName.trim();
    const trimmedCategory = category.trim();
    if (!trimmedName || !trimmedCategory) return;

    setIsCreatingProduct(true);
    setMessage({ type: "", text: "" });
    try {
      await createProductTemplate({
        templateName: trimmedName,
        category: trimmedCategory,
        baseSpecs: baseSpecs.trim(),
      });
      setMessage({
        type: "success",
        text: `Đã thêm mẫu thiết bị mới "${trimmedName}" vào danh mục C2M và làm mới cache Redis!`,
      });
      setTemplateName("");
      setBaseSpecs("");
      await fetchAllData();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể tạo mẫu thiết bị."),
      });
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleCreateSku = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedTemplateId === "") return;

    const supplierObj =
      SUPPLIER_ACCOUNTS.find((s) => s.username === selectedSupplierUser) ?? SUPPLIER_ACCOUNTS[0];

    setIsCreatingSku(true);
    setMessage({ type: "", text: "" });
    try {
      await createSupplierSku({
        templateId: Number(selectedTemplateId),
        supplierName: supplierObj.name,
        supplierUsername: supplierObj.username,
        baseCost: Number(baseCost),
        availableStock: Number(availableStock),
        leadTimeDays: Number(leadTimeDays),
      });
      setMessage({
        type: "success",
        text: `Đã gán năng lực sản xuất mới cho ${supplierObj.name}!`,
      });
      await fetchAllData();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể đăng ký cấu hình xưởng."),
      });
    } finally {
      setIsCreatingSku(false);
    }
  };

  const handleQuickRestock = async (skuId: number, amount: number) => {
    setRestockingId(skuId);
    setMessage({ type: "", text: "" });
    try {
      await restockSupplierSku(skuId, amount);
      setMessage({
        type: "success",
        text: `Đã nhập bổ sung +${amount} đơn vị tồn kho cho mã SKU-${skuId}.`,
      });
      await fetchAllData();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Lỗi cập nhật tồn kho."),
      });
    } finally {
      setRestockingId(null);
    }
  };

  const handleCancelItem = async (item: OrderItemResponseDTO) => {
    const stateText = item.itemStatus === "IN_PRODUCTION" ? "đang sản xuất" : "chờ xác nhận";
    const confirmed = window.confirm(
      `Hủy khẩn cấp mục #${item.itemId} (${item.templateName ?? `Mẫu #${item.templateId}`} × ${item.quantity}, hiện ${stateText}) và hoàn lại tồn kho khả dụng cho xưởng?`
    );
    if (!confirmed) return;

    setCancellingItemId(item.itemId);
    setMessage({ type: "", text: "" });
    try {
      const res = await cancelAdminOrderItem(item.itemId);
      setMessage({
        type: "success",
        text: `Đã hủy mục #${res.data.itemId} (Đơn #${res.data.orderId}) và hoàn lại ${res.data.quantity} đơn vị vào tồn kho khả dụng.`,
      });
      await fetchAllData();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể hủy mục hàng này."),
      });
      // Nếu trạng thái vừa thay đổi phía xưởng (vd. vừa hoàn tất), tải lại toàn bộ dữ liệu cho khớp DB
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        await fetchAllData();
      }
    } finally {
      setCancellingItemId(null);
    }
  };

  // Thống kê tổng hợp toàn sàn (không tính doanh thu của các mục đã hủy)
  const totalOrders = orders.length;
  const activeOrdersCount = orders.filter((o) => o.status !== "CANCELLED").length;
  const allItems = orders.flatMap((o) => o.items ?? []);
  const cancelledItemsCount = allItems.filter((i) => i.itemStatus === "CANCELLED").length;
  const totalSystemRevenue = allItems
    .filter((i) => i.itemStatus !== "CANCELLED")
    .reduce((sum, i) => sum + (Number(i.subtotal) || 0), 0);
  const totalAvailableStock = skus.reduce((sum, s) => sum + (Number(s.availableStock) || 0), 0);
  const totalInProduction = skus.reduce((sum, s) => sum + (Number(s.inProductionStock) || 0), 0);

  const productMap = new Map(products.map((p) => [p.templateId, p.templateName]));

  const filteredOrders =
    statusFilter === "ALL" ? orders : orders.filter((o) => o.status === statusFilter);

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "ALL", label: "Tất cả", count: orders.length },
    {
      key: "PENDING",
      label: "Chờ xác nhận",
      count: orders.filter((o) => o.status === "PENDING").length,
    },
    {
      key: "IN_PRODUCTION",
      label: "Đang sản xuất",
      count: orders.filter((o) => o.status === "IN_PRODUCTION").length,
    },
    {
      key: "COMPLETED",
      label: "Hoàn tất",
      count: orders.filter((o) => o.status === "COMPLETED").length,
    },
    {
      key: "CANCELLED",
      label: "Đã hủy",
      count: orders.filter((o) => o.status === "CANCELLED").length,
    },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      {/* Header Quản trị */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Trung tâm Điều hành Hệ thống SSC
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Quản lý danh mục mẫu thiết bị, điều tiết năng lực xưởng và tài khoản người dùng
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          {activeTab === "OPERATIONS" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isLoading || cancellingItemId !== null}
              onClick={fetchAllData}
              className="gap-2 cursor-pointer"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
              <span>Đồng bộ dữ liệu</span>
            </Button>
          )}
          <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-1.5 rounded-full font-medium text-sm">
            <ShieldCheck className="h-4 w-4" />
            <span>Hệ thống</span>
          </div>
        </div>
      </div>

      {/* Thanh tab con bên trong trang Hệ thống */}
      <div className="mb-8 flex flex-wrap items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("OPERATIONS")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
            activeTab === "OPERATIONS"
              ? "border-emerald-600 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Điều hành C2M</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ACCOUNTS")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer -mb-px ${
            activeTab === "ACCOUNTS"
              ? "border-emerald-600 text-emerald-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Quản lý tài khoản</span>
        </button>
      </div>

      {activeTab === "ACCOUNTS" ? (
        <AdminAccountsTab />
      ) : (
        <>
          {/* 4 Thẻ KPI toàn hệ thống */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Tổng đơn toàn sàn</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{totalOrders}</p>
                  {totalOrders > activeOrdersCount && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      {activeOrdersCount} đơn còn hiệu lực
                    </p>
                  )}
                </div>
                <div className="p-3 bg-blue-100 text-blue-700 rounded-xl shrink-0">
                  <ClipboardList className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase text-slate-500">Giá trị hiệu lực</p>
                  <p className="text-xl font-bold text-emerald-700 mt-1 truncate">
                    {formatCurrency(totalSystemRevenue)}
                  </p>
                  {cancelledItemsCount > 0 && (
                    <p className="text-xs text-slate-400 mt-0.5">
                      Không tính {cancelledItemsCount} mục đã hủy
                    </p>
                  )}
                </div>
                <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl shrink-0">
                  <Wallet className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Tồn kho khả dụng</p>
                  <p className="text-2xl font-bold text-indigo-700 mt-1">{totalAvailableStock}</p>
                </div>
                <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl shrink-0">
                  <Layers className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200">
              <CardContent className="p-5 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">Đang gia công</p>
                  <p className="text-2xl font-bold text-amber-600 mt-1">{totalInProduction}</p>
                </div>
                <div className="p-3 bg-amber-100 text-amber-700 rounded-xl shrink-0">
                  <Factory className="h-5 w-5" />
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

          {/* Khu vực tạo mới Mẫu thiết bị & Năng lực xưởng */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Form 1: Thêm mẫu thiết bị */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-lg text-slate-800 flex items-center gap-2">
                  <PackagePlus className="h-5 w-5 text-emerald-600" />
                  <span>Thêm Mẫu Thiết bị Mới</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <form onSubmit={handleCreateProduct} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Tên thiết bị
                    </label>
                    <Input
                      required
                      placeholder="VD: Máy chủ biên SSC EdgeNode S2"
                      value={templateName}
                      onChange={(e) => setTemplateName(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Danh mục
                    </label>
                    <Input
                      required
                      placeholder="VD: Máy chủ / Laptop / Màn hình / Mạch nhúng"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Thông số kỹ thuật chuẩn
                    </label>
                    <Input
                      placeholder="VD: Xeon 16-Core, 64GB ECC, Khung rack 1U"
                      value={baseSpecs}
                      onChange={(e) => setBaseSpecs(e.target.value)}
                      className="mt-1"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isCreatingProduct}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                  >
                    {isCreatingProduct ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Thêm vào Danh mục Sản phẩm
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Form 2: Gán năng lực xưởng */}
            <Card className="border-slate-200 shadow-sm">
              <CardHeader className="border-b border-slate-100 pb-4">
                <CardTitle className="text-lg text-slate-800 flex items-center gap-2">
                  <Factory className="h-5 w-5 text-blue-600" />
                  <span>Đăng ký Năng lực Gia công Xưởng (SKU)</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-5">
                <form onSubmit={handleCreateSku} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Mẫu thiết bị
                      </label>
                      <select
                        value={selectedTemplateId}
                        onChange={(e) =>
                          setSelectedTemplateId(e.target.value ? Number(e.target.value) : "")
                        }
                        className="mt-1 w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
                      >
                        {products.map((p) => (
                          <option key={p.templateId} value={p.templateId}>
                            #{p.templateId} - {p.templateName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Xưởng gia công
                      </label>
                      <select
                        value={selectedSupplierUser}
                        onChange={(e) => setSelectedSupplierUser(e.target.value)}
                        className="mt-1 w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
                      >
                        {SUPPLIER_ACCOUNTS.map((s) => (
                          <option key={s.username} value={s.username}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Đơn giá (VNĐ)
                      </label>
                      <Input
                        type="number"
                        min="1000"
                        required
                        value={baseCost}
                        onChange={(e) => setBaseCost(Number(e.target.value))}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Tồn kho đầu
                      </label>
                      <Input
                        type="number"
                        min="0"
                        required
                        value={availableStock}
                        onChange={(e) => setAvailableStock(Number(e.target.value))}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold uppercase text-slate-600">
                        Hạn giao (Ngày)
                      </label>
                      <Input
                        type="number"
                        min="1"
                        required
                        value={leadTimeDays}
                        onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                        className="mt-1"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isCreatingSku || products.length === 0 || selectedTemplateId === ""}
                    className="w-full bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  >
                    {isCreatingSku ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Plus className="h-4 w-4 mr-2" />
                    )}
                    Lưu Cấu hình Xưởng
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Bảng giám sát năng lực & tồn kho các xưởng */}
          <Card className="border-slate-200 shadow-sm mb-8">
            <CardHeader className="border-b border-slate-100 pb-4">
              <CardTitle className="text-lg text-slate-800">
                Ma trận Năng lực & Tồn kho các Xưởng (Supplier_SKU)
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Thiết bị</th>
                    <th className="px-4 py-3">Xưởng gia công</th>
                    <th className="px-4 py-3 text-right">Đơn giá</th>
                    <th className="px-4 py-3 text-right">Khả dụng</th>
                    <th className="px-4 py-3 text-right">Đang sản xuất</th>
                    <th className="px-4 py-3 text-right">Thời gian</th>
                    <th className="px-4 py-3 text-right">Bổ sung kho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {skus.map((sku) => (
                    <tr key={sku.skuId} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">SKU-{sku.skuId}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">
                        {productMap.get(sku.templateId) || `Template #${sku.templateId}`}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-700">{sku.supplierName}</div>
                        <div className="text-xs text-slate-400">{sku.supplierUsername || "—"}</div>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-blue-700">
                        {formatCurrency(sku.baseCost)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">
                        {sku.availableStock}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-amber-600">
                        {sku.inProductionStock ?? 0}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">{sku.leadTimeDays} ngày</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={restockingId === sku.skuId}
                          onClick={() => handleQuickRestock(sku.skuId, 50)}
                          className="text-xs cursor-pointer"
                        >
                          {restockingId === sku.skuId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                          ) : (
                            <Plus className="h-3.5 w-3.5 mr-1" />
                          )}
                          50 đơn vị
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Bảng giám sát toàn bộ đơn hàng (Order + Order_Items) */}
          <Card className="border-slate-200 shadow-sm">
            <CardHeader className="flex flex-col gap-4 border-b border-slate-100 pb-4">
              <div>
                <CardTitle className="text-lg text-slate-800">
                  Nhật ký Đơn hàng Toàn hệ thống
                </CardTitle>
                <p className="text-sm text-slate-500 mt-0.5">
                  Hệ thống có thể hủy khẩn cấp các mục ở trạng thái Chờ xác nhận hoặc Đang sản xuất để hoàn kho
                </p>
              </div>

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

            <CardContent className="pt-5">
              {isLoading && orders.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-slate-500 gap-2 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                  <span>Đang tải nhật ký đơn hàng...</span>
                </div>
              ) : orders.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500">
                  Hệ thống chưa ghi nhận đơn hàng nào.
                </div>
              ) : filteredOrders.length === 0 ? (
                <div className="text-center py-8 text-sm text-slate-500">
                  Không có đơn hàng nào ở trạng thái đang lọc.
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredOrders.map((order) => (
                    <div
                      key={order.orderId}
                      className="rounded-xl border border-slate-200 overflow-hidden bg-white"
                    >
                      {/* Header đơn cha */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-5 py-3.5 border-b border-slate-200">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-bold text-slate-900 text-base">
                            Đơn #{order.orderId}
                          </span>
                          <StatusBadge status={order.status} />
                          <span className="text-xs font-medium text-slate-600">
                            Khách: {order.customerUsername ?? `ID #${order.customerId}`}
                          </span>
                          <span className="text-xs text-slate-500">
                            Tạo lúc: {formatDateTime(order.createdAt)}
                          </span>
                        </div>
                        <div className="text-sm">
                          <span className="text-slate-500">Tổng hiệu lực: </span>
                          <span className="font-extrabold text-emerald-700">
                            {formatCurrency(order.totalCost)}
                          </span>
                        </div>
                      </div>

                      {/* Danh sách Order_Items con */}
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-sm">
                          <thead>
                            <tr className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wider text-slate-500">
                              <th className="px-4 py-2.5">Mục</th>
                              <th className="px-4 py-2.5">Thiết bị</th>
                              <th className="px-4 py-2.5">Xưởng thực hiện</th>
                              <th className="px-4 py-2.5">Hạn giao</th>
                              <th className="px-4 py-2.5 text-right">SL</th>
                              <th className="px-4 py-2.5 text-right">Đơn giá</th>
                              <th className="px-4 py-2.5 text-right">Thành tiền</th>
                              <th className="px-4 py-2.5">Trạng thái</th>
                              <th className="px-4 py-2.5 text-right">Thao tác</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {(order.items ?? []).map((item) => {
                              const isCancelled = item.itemStatus === "CANCELLED";
                              const canAdminCancel =
                                item.itemStatus === "PENDING" ||
                                item.itemStatus === "IN_PRODUCTION";
                              return (
                                <tr
                                  key={item.itemId}
                                  className={
                                    isCancelled
                                      ? "bg-slate-50/50 text-slate-400"
                                      : "hover:bg-slate-50/60"
                                  }
                                >
                                  <td className="px-4 py-3 font-medium">#{item.itemId}</td>
                                  <td className="px-4 py-3">
                                    <div
                                      className={`font-semibold ${
                                        isCancelled ? "line-through text-slate-400" : "text-slate-800"
                                      }`}
                                    >
                                      {item.templateName ?? `Mẫu #${item.templateId}`}
                                    </div>
                                    <div className="text-xs text-slate-500">{item.category ?? "—"}</div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div className="font-medium">
                                      {item.supplierName ?? `SKU #${item.skuId}`}
                                    </div>
                                    <div className="text-xs text-slate-400">
                                      SKU-{item.skuId}
                                      {item.supplierUsername ? ` • ${item.supplierUsername}` : ""}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3">
                                    <div>
                                      {item.leadTimeDays ?? "—"} / {item.maxLeadTimeDays} ngày
                                    </div>
                                    <div className="text-xs text-slate-400">
                                      {formatDateTime(item.updatedAt)}
                                    </div>
                                  </td>
                                  <td className="px-4 py-3 text-right font-medium">{item.quantity}</td>
                                  <td className="px-4 py-3 text-right">
                                    {formatCurrency(item.unitCost)}
                                  </td>
                                  <td
                                    className={`px-4 py-3 text-right font-semibold ${
                                      isCancelled ? "line-through text-slate-400" : "text-blue-700"
                                    }`}
                                  >
                                    {formatCurrency(item.subtotal)}
                                  </td>
                                  <td className="px-4 py-3">
                                    <StatusBadge status={item.itemStatus} />
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    {canAdminCancel ? (
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={cancellingItemId === item.itemId}
                                        onClick={() => handleCancelItem(item)}
                                        className="text-red-600 border-red-200 hover:bg-red-50 gap-1 cursor-pointer"
                                      >
                                        {cancellingItemId === item.itemId ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <XCircle className="h-3.5 w-3.5" />
                                        )}
                                        <span>Hủy (hoàn kho)</span>
                                      </Button>
                                    ) : (
                                      <span className="text-xs text-slate-400">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}