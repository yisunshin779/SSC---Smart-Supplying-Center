import { useState, useEffect, useCallback } from "react";
import {
  getAvailableProducts,
  getAllAdminOrders,
  getAllAdminSkus,
  createProductTemplate,
  createSupplierSku,
  restockSupplierSku,
} from "../services/api";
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
} from "lucide-react";

const SUPPLIER_ACCOUNTS = [
  { username: "supplier_bacninh", name: "Xưởng CNC Bắc Ninh" },
  { username: "supplier_hcm", name: "Tổ hợp Điện tử Thủ Đức" },
  { username: "supplier_danang", name: "Xưởng Mạch nhúng Đà Nẵng" },
];

export default function SystemAdminDashboard() {
  const [products, setProducts] = useState<any[]>([]);
  const [skus, setSkus] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [restockingId, setRestockingId] = useState<number | null>(null);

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
      const [prodRes, skuRes, orderRes]: any = await Promise.all([
        getAvailableProducts(),
        getAllAdminSkus(),
        getAllAdminOrders(),
      ]);

      const prodList = prodRes?.data || [];
      setProducts(prodList);
      setSkus(skuRes?.data || []);
      setOrders(orderRes?.data || []);

      if (prodList.length > 0 && selectedTemplateId === "") {
        setSelectedTemplateId(prodList[0].templateId);
      }
    } catch (error) {
      console.error("Lỗi tải dữ liệu quản trị:", error);
      setMessage({
        type: "error",
        text: "❌ Không thể tải dữ liệu điều hành. Vui lòng kiểm tra quyền ROLE_ADMIN.",
      });
    } finally {
      setIsLoading(false);
    }
  }, [selectedTemplateId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!templateName.trim() || !category.trim()) return;

    setIsCreatingProduct(true);
    setMessage({ type: "", text: "" });
    try {
      await createProductTemplate({ templateName, category, baseSpecs });
      setMessage({
        type: "success",
        text: `✅ Đã thêm mẫu thiết bị mới "${templateName}" vào danh mục C2M!`,
      });
      setTemplateName("");
      setBaseSpecs("");
      await fetchAllData();
    } catch (error: any) {
      setMessage({
        type: "error",
        text: `❌ ${error?.response?.data || "Không thể tạo mẫu thiết bị."}`,
      });
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const handleCreateSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplateId) return;

    const supplierObj =
      SUPPLIER_ACCOUNTS.find((s) => s.username === selectedSupplierUser) || SUPPLIER_ACCOUNTS[0];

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
        text: `✅ Đã gán năng lực sản xuất mới cho ${supplierObj.name}!`,
      });
      await fetchAllData();
    } catch (error: any) {
      setMessage({
        type: "error",
        text: `❌ ${error?.response?.data || "Không thể đăng ký cấu hình xưởng."}`,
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
        text: `✅ Đã nhập bổ sung +${amount} đơn vị tồn kho cho mã SKU-${skuId}.`,
      });
      await fetchAllData();
    } catch (error: any) {
      setMessage({
        type: "error",
        text: `❌ ${error?.response?.data || "Lỗi cập nhật tồn kho."}`,
      });
    } finally {
      setRestockingId(null);
    }
  };

  // Thống kê tổng hợp toàn sàn
  const totalOrders = orders.length;
  const totalSystemRevenue = orders.reduce((sum, o) => sum + (Number(o.totalCost) || 0), 0);
  const totalAvailableStock = skus.reduce((sum, s) => sum + (Number(s.availableStock) || 0), 0);
  const totalInProduction = skus.reduce((sum, s) => sum + (Number(s.inProductionStock) || 0), 0);

  const productMap = new Map(products.map((p) => [p.templateId, p.templateName]));

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      {/* Header Quản trị */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 border-b pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
            Trung tâm Điều hành Hệ thống SSC
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Quản lý danh mục mẫu thiết bị, điều tiết năng lực xưởng và giám sát chuỗi cung ứng C2M
          </p>
        </div>
        <div className="flex items-center gap-3 self-start">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={fetchAllData}
            className="gap-2 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
            <span>Đồng bộ dữ liệu</span>
          </Button>
          <div className="flex items-center gap-2 text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-1.5 rounded-full font-medium text-sm">
            <ShieldCheck className="h-4 w-4" />
            <span>Quản trị viên</span>
          </div>
        </div>
      </div>

      {/* 4 Thẻ KPI toàn hệ thống */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Tổng đơn toàn sàn</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalOrders}</p>
            </div>
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <ClipboardList className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Tổng giá trị giao dịch</p>
              <p className="text-xl font-bold text-emerald-700 mt-1">
                {totalSystemRevenue.toLocaleString("vi-VN")} ₫
              </p>
            </div>
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
              <Wallet className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Tồn kho khả dụng</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1">{totalAvailableStock}</p>
            </div>
            <div className="p-3 bg-indigo-100 text-indigo-700 rounded-xl">
              <Layers className="h-5 w-5" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase text-slate-500">Đang gia công</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{totalInProduction}</p>
            </div>
            <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
              <Factory className="h-5 w-5" />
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
                    onChange={(e) => setSelectedTemplateId(Number(e.target.value))}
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
                    min="1"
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
                disabled={isCreatingSku || products.length === 0}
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
                    {(Number(sku.baseCost) || 0).toLocaleString("vi-VN")} ₫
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

      {/* Bảng giám sát toàn bộ đơn hàng trên sàn */}
      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-lg text-slate-800">
            Nhật ký Đơn hàng Toàn hệ thống
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5 overflow-x-auto">
          {orders.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-500">
              Hệ thống chưa ghi nhận đơn hàng nào.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Thiết bị</th>
                  <th className="px-4 py-3">Xưởng thực hiện</th>
                  <th className="px-4 py-3 text-right">Số lượng</th>
                  <th className="px-4 py-3 text-right">Tổng giá trị</th>
                  <th className="px-4 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-semibold text-slate-900">#{order.orderId}</td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">{order.templateName}</div>
                      <div className="text-xs text-slate-500">{order.category}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{order.supplierName}</td>
                    <td className="px-4 py-3 text-right font-medium">{order.quantity}</td>
                    <td className="px-4 py-3 text-right font-semibold text-blue-700">
                      {(Number(order.totalCost) || 0).toLocaleString("vi-VN")} ₫
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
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
          )}
        </CardContent>
      </Card>
    </div>
  );
}