import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  getAvailableProducts,
  getProductCategories,
  previewOrder,
  getCart,
  addCartItem,
  removeCartItem,
  clearCart,
  checkoutCart,
  placeOrder,
  getMyOrders,
  cancelCustomerOrderItem,
  getApiErrorMessage,
} from "../services/api";
import type {
  CartItemDTO,
  OrderItemResponseDTO,
  OrderResponseDTO,
  OrderStatus,
  ProductTemplate,
  QuotePreviewDTO,
} from "../types/ssc";
import ProductImage from "../components/ProductImage";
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
  Search,
  Trash2,
  Eye,
  Plus,
  XCircle,
  Factory,
} from "lucide-react";

type BannerMessage = {
  type: "" | "success" | "error" | "info";
  text: string;
};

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

function MessageBanner({ message }: { message: BannerMessage }) {
  if (!message.text) return null;
  return (
    <div
      className={`mt-4 p-4 rounded-lg flex items-center gap-3 font-medium text-sm ${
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
      <span>{message.text}</span>
    </div>
  );
}

export default function CustomerStorefront() {
  // Danh mục & bộ lọc
  const [products, setProducts] = useState<ProductTemplate[]>([]);
  const [catalogCache, setCatalogCache] = useState<Record<number, ProductTemplate>>({});
  const [categories, setCategories] = useState<string[]>([]);
  const [searchInput, setSearchInput] = useState<string>("");
  const [debouncedQuery, setDebouncedQuery] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedProduct, setSelectedProduct] = useState<ProductTemplate | null>(null);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [loadError, setLoadError] = useState<string>("");

  // Tham số cấu hình đơn hàng & báo giá dự kiến
  const [quantity, setQuantity] = useState<number>(100);
  const [maxLeadTime, setMaxLeadTime] = useState<number>(15);
  const [preview, setPreview] = useState<QuotePreviewDTO | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [isOrdering, setIsOrdering] = useState(false);
  const [configMessage, setConfigMessage] = useState<BannerMessage>({ type: "", text: "" });

  // Giỏ hàng tạm trên Redis
  const [cartItems, setCartItems] = useState<CartItemDTO[]>([]);
  const [isLoadingCart, setIsLoadingCart] = useState(false);
  const [removingKey, setRemovingKey] = useState<string | null>(null);
  const [isClearingCart, setIsClearingCart] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [cartMessage, setCartMessage] = useState<BannerMessage>({ type: "", text: "" });

  // Lịch sử đơn hàng (Order + Order_Items)
  const [myOrders, setMyOrders] = useState<OrderResponseDTO[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [cancellingItemId, setCancellingItemId] = useState<number | null>(null);
  const [orderMessage, setOrderMessage] = useState<BannerMessage>({ type: "", text: "" });

  const navigate = useNavigate();

  const token = localStorage.getItem("token");
  const role = localStorage.getItem("role");
  const isCustomer = Boolean(token && role === "ROLE_CUSTOMER");

  // Debounce từ khóa tìm kiếm để giảm request lặp
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Tải danh sách danh mục 1 lần
  useEffect(() => {
    getProductCategories()
      .then((res) => {
        setCategories(Array.isArray(res.data) ? res.data : []);
      })
      .catch((error) => {
        console.error("Lỗi tải danh mục:", error);
      });
  }, []);

  // Tải danh sách sản phẩm theo từ khóa và danh mục
  useEffect(() => {
    let cancelled = false;
    setIsLoadingProducts(true);

    getAvailableProducts(debouncedQuery, selectedCategory)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setProducts(list);
        setCatalogCache((prev) => {
          const next = { ...prev };
          for (const prod of list) {
            next[prod.templateId] = prod;
          }
          return next;
        });
        setLoadError("");
      })
      .catch((error) => {
        if (cancelled) return;
        console.error("Lỗi tải danh mục sản phẩm:", error);
        const status = error?.response?.status;
        if (status === 403 || status === 401) {
          setLoadError(
            "API danh mục sản phẩm đang bị khóa quyền truy cập (401/403). Hãy kiểm tra rule HttpMethod.GET /api/products trong SecurityConfig."
          );
        } else {
          setLoadError("Không thể kết nối tới máy chủ để tải danh mục thiết bị.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProducts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, selectedCategory]);

  const productByName = useMemo(() => {
    const map = new Map<string, ProductTemplate>();
    Object.values(catalogCache).forEach((p) => {
      map.set(p.templateName, p);
    });
    return map;
  }, [catalogCache]);

  const fetchCart = useCallback(async () => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");
    if (!currentToken || currentRole !== "ROLE_CUSTOMER") {
      setCartItems([]);
      return;
    }

    setIsLoadingCart(true);
    try {
      const res = await getCart();
      setCartItems(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Lỗi tải giỏ hàng Redis:", error);
    } finally {
      setIsLoadingCart(false);
    }
  }, []);

  const fetchMyOrders = useCallback(async () => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");
    if (!currentToken || currentRole !== "ROLE_CUSTOMER") {
      setMyOrders([]);
      return;
    }

    setIsLoadingOrders(true);
    try {
      const res = await getMyOrders();
      setMyOrders(Array.isArray(res.data) ? res.data : []);
    } catch (error) {
      console.error("Lỗi tải lịch sử đơn hàng:", error);
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    fetchCart();
    fetchMyOrders();
  }, [fetchCart, fetchMyOrders]);

  // Kiểm tra quyền Khách hàng & dữ liệu đầu vào trước khi gọi API đặt/báo giá
  const ensureCustomerAndValidInput = (targetMessageSetter: (m: BannerMessage) => void) => {
    const currentToken = localStorage.getItem("token");
    const currentRole = localStorage.getItem("role");

    if (!currentToken) {
      navigate("/login");
      return false;
    }
    if (currentRole !== "ROLE_CUSTOMER") {
      targetMessageSetter({
        type: "error",
        text: "Chỉ tài khoản Khách hàng (ROLE_CUSTOMER) mới có quyền thực hiện thao tác này.",
      });
      return false;
    }
    if (!selectedProduct) {
      targetMessageSetter({
        type: "error",
        text: "Vui lòng chọn một mẫu thiết bị trước.",
      });
      return false;
    }
    if (!quantity || quantity < 1) {
      targetMessageSetter({
        type: "error",
        text: "Số lượng yêu cầu tối thiểu phải là 1 đơn vị.",
      });
      return false;
    }
    return true;
  };

  const handleSelectProduct = (product: ProductTemplate) => {
    setSelectedProduct(product);
    setPreview(null);
    setConfigMessage({ type: "", text: "" });
  };

  const handleQuantityChange = (raw: string) => {
    const parsed = Math.max(1, Math.floor(Number(raw) || 1));
    setQuantity(parsed);
    setPreview(null);
  };

  const handleLeadTimeChange = (days: number) => {
    setMaxLeadTime(days);
    setPreview(null);
  };

  const handlePreviewQuote = async () => {
    if (!ensureCustomerAndValidInput(setConfigMessage) || !selectedProduct) return;

    setIsPreviewing(true);
    setPreview(null);
    setConfigMessage({
      type: "info",
      text: "Đang chạy thuật toán tìm xưởng tối ưu (chỉ xem trước, chưa khóa tồn kho)...",
    });

    try {
      const res = await previewOrder({
        templateId: selectedProduct.templateId,
        quantity,
        maxLeadTimeDays: maxLeadTime,
      });
      setPreview(res.data);
      setConfigMessage({ type: "", text: "" });
    } catch (error) {
      setConfigMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Hiện không có xưởng nào đáp ứng cấu hình và hạn giao này."
        ),
      });
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleAddToCart = async () => {
    if (!ensureCustomerAndValidInput(setConfigMessage) || !selectedProduct) return;

    setIsAddingToCart(true);
    setConfigMessage({
      type: "info",
      text: "Đang kiểm tra năng lực cung ứng và lưu vào giỏ hàng tạm (Redis)...",
    });

    try {
      const res = await addCartItem({
        templateId: selectedProduct.templateId,
        quantity,
        maxLeadTimeDays: maxLeadTime,
      });
      await fetchCart();
      setCartMessage({ type: "", text: "" });
      setConfigMessage({
        type: "success",
        text: `Đã thêm '${res.data.templateName}' (tổng SL trong giỏ: ${res.data.quantity}, hạn giao ${res.data.maxLeadTimeDays} ngày).`,
      });
    } catch (error) {
      setConfigMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể thêm mẫu thiết bị vào giỏ hàng."),
      });
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handlePlaceDirectOrder = async () => {
    if (!ensureCustomerAndValidInput(setConfigMessage) || !selectedProduct) return;

    setIsOrdering(true);
    setConfigMessage({
      type: "info",
      text: "Hệ thống SSC đang khóa tồn kho và định tuyến...",
    });

    try {
      const res = await placeOrder({
        templateId: selectedProduct.templateId,
        quantity,
        maxLeadTimeDays: maxLeadTime,
      });
      const created = res.data;
      const items = created.items ?? [];
      const isSplit = items.length > 1;
      const splitDetail = isSplit
        ? ` (${items
            .map((item) => `${item.supplierName ?? `SKU #${item.skuId}`}: ${item.quantity} đv`)
            .join(", ")})`
        : "";
      const splitNote = isSplit
        ? ` — Đã tự động tách thành ${items.length} lệnh gia công con${splitDetail}`
        : "";

      setPreview(null);
      setConfigMessage({
        type: "success",
        text: `Đặt hàng thành công (Mã đơn #${created.orderId}${splitNote} — Tổng ${formatCurrency(created.totalCost)}). Đơn đang chờ xưởng xác nhận.`,
      });
      await fetchMyOrders();
    } catch (error) {
      setConfigMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Rất tiếc, tổng tồn kho các xưởng đáp ứng hạn giao hiện không đủ cho yêu cầu này."
        ),
      });
    } finally {
      setIsOrdering(false);
    }
  };

  const handleRemoveCartItem = async (itemKey: string) => {
    setRemovingKey(itemKey);
    setCartMessage({ type: "", text: "" });
    try {
      await removeCartItem(itemKey);
      setCartItems((prev) => prev.filter((item) => item.itemKey !== itemKey));
    } catch (error) {
      setCartMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể xóa mục khỏi giỏ hàng."),
      });
    } finally {
      setRemovingKey(null);
    }
  };

  const handleClearCart = async () => {
    if (cartItems.length === 0) return;
    if (!window.confirm("Xóa toàn bộ mục hàng đang lưu tạm trong giỏ?")) return;

    setIsClearingCart(true);
    setCartMessage({ type: "", text: "" });
    try {
      await clearCart();
      setCartItems([]);
      setCartMessage({ type: "success", text: "Đã xóa sạch giỏ hàng tạm." });
    } catch (error) {
      setCartMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể xóa giỏ hàng."),
      });
    } finally {
      setIsClearingCart(false);
    }
  };

  const handleCheckoutCart = async () => {
    if (!isCustomer) {
      navigate("/login");
      return;
    }
    if (cartItems.length === 0) return;

    setIsCheckingOut(true);
    setCartMessage({
      type: "info",
      text: "Đang định tuyến lại trên tồn kho thực tế và khởi tạo đơn hàng...",
    });

    try {
      const res = await checkoutCart();
      const created = res.data;
      setCartItems([]);
      setPreview(null);
      setCartMessage({
        type: "success",
        text: `Chốt giỏ thành công! Đã tạo đơn #${created.orderId} gồm ${created.items.length} mục hàng (Tổng ${formatCurrency(created.totalCost)}).`,
      });
      await fetchMyOrders();
    } catch (error) {
      setCartMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Chốt đơn thất bại do tồn kho thay đổi. Giỏ hàng Redis vẫn được giữ nguyên để bạn chỉnh sửa."
        ),
      });
    } finally {
      setIsCheckingOut(false);
    }
  };

  const handleCancelOrderItem = async (item: OrderItemResponseDTO) => {
    const ok = window.confirm(
      `Hủy mục hàng #${item.itemId} (${item.templateName ?? `Mẫu #${item.templateId}`} × ${item.quantity}) và hoàn lại tồn kho cho xưởng?`
    );
    if (!ok) return;

    setCancellingItemId(item.itemId);
    setOrderMessage({ type: "", text: "" });
    try {
      const res = await cancelCustomerOrderItem(item.itemId);
      setPreview(null);
      setOrderMessage({
        type: "success",
        text: `Đã hủy mục #${res.data.itemId} (thuộc đơn #${res.data.orderId}) và hoàn tồn kho về xưởng.`,
      });
      await fetchMyOrders();
    } catch (error) {
      setOrderMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể hủy mục hàng này."),
      });
    } finally {
      setCancellingItemId(null);
    }
  };

  const cartEstimatedTotal = cartItems.reduce(
    (sum, item) => sum + (Number(item.estimatedTotalCost) || 0),
    0
  );
  const hasActiveFilter = Boolean(debouncedQuery) || selectedCategory !== "all";
  const isConfigBusy = isPreviewing || isAddingToCart || isOrdering;

  return (
    <div className="p-8 max-w-6xl mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 border-b pb-4">
        <div>
          <h1 className="text-3xl font-extrabold text-blue-800 tracking-tight">
            SSC - Hệ thống cung ứng thông minh các Thiết bị Điện tử
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Tìm kiếm thiết bị, xem trước báo giá, gom giỏ hàng và đặt sản xuất C2M
          </p>
        </div>
        <div className="flex items-center gap-2 text-blue-600 bg-blue-50 px-4 py-2 rounded-full font-medium self-start">
          <ShoppingCart className="h-5 w-5" />
          <span>
            Cổng Khách Hàng{isCustomer && cartItems.length > 0 ? ` • Giỏ (${cartItems.length})` : ""}
          </span>
        </div>
      </div>

      {/* Thanh tìm kiếm & lọc danh mục */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 mb-6 shadow-sm flex flex-col md:flex-row md:items-center gap-4">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên thiết bị hoặc thông số kỹ thuật..."
            className="pl-9 h-10"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={selectedCategory === "all" ? "default" : "outline"}
            className={
              selectedCategory === "all" ? "bg-blue-600 hover:bg-blue-700" : "text-slate-600"
            }
            onClick={() => setSelectedCategory("all")}
          >
            Tất cả
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat}
              type="button"
              size="sm"
              variant={selectedCategory === cat ? "default" : "outline"}
              className={
                selectedCategory === cat ? "bg-blue-600 hover:bg-blue-700" : "text-slate-600"
              }
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </Button>
          ))}
        </div>
      </div>

      {/* Lưới sản phẩm */}
      {isLoadingProducts ? (
        <div className="flex flex-col items-center justify-center py-20 text-blue-600">
          <Loader2 className="h-10 w-10 animate-spin mb-4" />
          <p className="font-medium text-lg">Đang tải danh mục thiết bị...</p>
        </div>
      ) : loadError ? (
        <div className="p-5 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-center gap-3 mb-8">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span className="font-medium">{loadError}</span>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-14 bg-white rounded-xl border border-dashed border-slate-300 text-slate-500 mb-10">
          <p className="mb-3">
            {hasActiveFilter
              ? "Không tìm thấy mẫu thiết bị phù hợp với bộ lọc hiện tại."
              : "Hiện chưa có mẫu thiết bị nào trong cơ sở dữ liệu."}
          </p>
          {hasActiveFilter && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setDebouncedQuery("");
                setSelectedCategory("all");
              }}
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
          {products.map((p) => {
            const isSelected = selectedProduct?.templateId === p.templateId;
            return (
              <Card
                key={p.templateId}
                className={`cursor-pointer overflow-hidden p-0 gap-0 transition-all duration-200 hover:shadow-lg ${
                  isSelected
                    ? "border-blue-600 ring-2 ring-blue-200 bg-blue-50/20"
                    : "border-slate-200 hover:border-blue-400"
                }`}
                onClick={() => handleSelectProduct(p)}
              >
                <div className="relative">
                  <ProductImage
                    imageUrl={p.imageUrl}
                    alt={p.templateName}
                    category={p.category}
                    className="aspect-[4/3] w-full border-b border-slate-100"
                  />
                  {isSelected && (
                    <span className="absolute top-3 right-3 p-1.5 bg-blue-600 text-white rounded-full shadow-md">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <CardHeader className="p-5">
                  <div className="mb-2">
                    <span className="inline-flex text-xs font-semibold px-2.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {p.category}
                    </span>
                  </div>
                  <CardTitle className="text-lg text-slate-800">{p.templateName}</CardTitle>
                  {p.baseSpecs && (
                    <p className="text-sm text-slate-500 mt-2 leading-relaxed">{p.baseSpecs}</p>
                  )}
                </CardHeader>
              </Card>
            );
          })}
        </div>
      )}

      {/* Bảng cấu hình sản phẩm đã chọn */}
      {selectedProduct && (
        <Card className="bg-white shadow-xl border-blue-100 border-t-4 border-t-blue-600 mb-10">
          <CardContent className="p-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
              <ProductImage
                imageUrl={selectedProduct.imageUrl}
                alt={selectedProduct.templateName}
                category={selectedProduct.category}
                className="h-20 w-28 rounded-lg border border-slate-200 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-2xl font-bold text-slate-800">
                  Bảng cấu hình gia công:{" "}
                  <span className="text-blue-700">{selectedProduct.templateName}</span>
                </h2>
                {selectedProduct.baseSpecs && (
                  <p className="text-sm text-slate-500 mt-1">{selectedProduct.baseSpecs}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
              <div className="space-y-3">
                <label className="text-sm font-semibold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                  <Package className="h-4 w-4" /> Số lượng yêu cầu (Đơn vị)
                </label>
                <Input
                  type="number"
                  min={1}
                  className="h-12 text-lg font-medium focus-visible:ring-blue-500"
                  value={quantity}
                  onChange={(e) => handleQuantityChange(e.target.value)}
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
                          ? "bg-blue-600 hover:bg-blue-700 h-12 flex-1"
                          : "h-12 flex-1 text-slate-600"
                      }
                      onClick={() => handleLeadTimeChange(days)}
                    >
                      {days} ngày
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {/* Kết quả xem trước báo giá */}
            {preview && (
              <div
                className={`mb-6 rounded-xl border p-5 ${
                  preview.split
                    ? "border-amber-300 bg-amber-50/70"
                    : "border-blue-200 bg-blue-50/70"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-slate-800">
                    <Factory
                      className={`h-5 w-5 ${preview.split ? "text-amber-700" : "text-blue-700"}`}
                    />
                    <span>
                      {preview.split
                        ? `Tự động tách đơn sang ${preview.allocations.length} xưởng gia công`
                        : `Xưởng dự kiến: ${preview.allocations[0]?.supplierName}`}
                    </span>
                    {preview.split && (
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                        Tách đơn
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-600 font-medium">
                    Chưa khóa tồn kho — số liệu có thể thay đổi lúc chốt đơn
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
                  <div className="bg-white rounded-lg p-3 border border-slate-200/80">
                    <div className="text-slate-500 text-xs">
                      {preview.split ? "Đơn giá bình quân" : "Đơn giá nền"}
                    </div>
                    <div className="font-bold text-slate-800 mt-1">
                      {formatCurrency(preview.averageUnitCost)}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-slate-200/80">
                    <div className="text-slate-500 text-xs">Tổng chi phí dự kiến</div>
                    <div className="font-bold text-blue-700 mt-1">
                      {formatCurrency(preview.totalCost)}
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-slate-200/80">
                    <div className="text-slate-500 text-xs">Giao muộn nhất</div>
                    <div className="font-bold text-slate-800 mt-1">
                      {preview.estimatedLeadTimeDays} ngày (tối đa {preview.maxLeadTimeDays})
                    </div>
                  </div>
                  <div className="bg-white rounded-lg p-3 border border-slate-200/80">
                    <div className="text-slate-500 text-xs">Tổng tồn kho đạt hạn</div>
                    <div className="font-bold text-emerald-700 mt-1">
                      {preview.totalAvailableStock.toLocaleString("vi-VN")} đơn vị
                    </div>
                  </div>
                </div>

                {/* Chi tiết phân bổ từng xưởng */}
                <div className="overflow-x-auto bg-white rounded-lg border border-slate-200/80">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 uppercase">
                        <th className="px-3 py-2">Xưởng gia công</th>
                        <th className="px-3 py-2 text-right">SL phân bổ</th>
                        <th className="px-3 py-2 text-right">Tồn khả dụng</th>
                        <th className="px-3 py-2 text-right">Đơn giá</th>
                        <th className="px-3 py-2 text-right">Thành tiền</th>
                        <th className="px-3 py-2 text-right">Hạn giao</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {preview.allocations.map((alloc) => (
                        <tr key={alloc.skuId}>
                          <td className="px-3 py-2 font-medium text-slate-800">
                            {alloc.supplierName}{" "}
                            <span className="text-slate-400">(SKU #{alloc.skuId})</span>
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-blue-700">
                            {alloc.allocatedQuantity}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-700">
                            {alloc.availableStock}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {formatCurrency(alloc.unitCost)}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold">
                            {formatCurrency(alloc.subtotal)}
                          </td>
                          <td className="px-3 py-2 text-right">{alloc.leadTimeDays} ngày</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Nhóm 3 hành động */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={isConfigBusy}
                onClick={handlePreviewQuote}
                className="h-12 text-blue-700 border-blue-300 hover:bg-blue-50 cursor-pointer"
              >
                {isPreviewing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Eye className="mr-2 h-4 w-4" />
                )}
                Xem trước báo giá
              </Button>

              <Button
                type="button"
                size="lg"
                disabled={isConfigBusy}
                onClick={handleAddToCart}
                className="h-12 bg-blue-600 hover:bg-blue-700 cursor-pointer"
              >
                {isAddingToCart ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Thêm vào giỏ hàng
              </Button>

              <Button
                type="button"
                size="lg"
                variant="secondary"
                disabled={isConfigBusy}
                onClick={handlePlaceDirectOrder}
                className="h-12 bg-slate-900 hover:bg-slate-800 text-white cursor-pointer"
              >
                {isOrdering ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <ShoppingCart className="mr-2 h-4 w-4" />
                )}
                Đặt ngay 1 mục
              </Button>
            </div>

            <MessageBanner message={configMessage} />
          </CardContent>
        </Card>
      )}

      {/* Giỏ hàng tạm trên Redis */}
      {isCustomer && (
        <Card className="bg-white border-slate-200 shadow-sm mb-10">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-lg">
                <ShoppingCart className="h-5 w-5" />
              </div>
              <div>
                <CardTitle className="text-xl text-slate-800">
                  Giỏ hàng tạm
                  {cartItems.length > 0 && (
                    <span className="ml-2 text-sm font-semibold text-indigo-600">
                      ({cartItems.length} mục)
                    </span>
                  )}
                </CardTitle>
                <p className="text-sm text-slate-500 mt-0.5">
                  Tự cộng dồn khi trùng mẫu + hạn giao; giá và xưởng sẽ được định tuyến lại khi chốt đơn
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoadingCart}
                onClick={fetchCart}
                className="gap-2 text-slate-700 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${isLoadingCart ? "animate-spin" : ""}`} />
                <span>Làm mới</span>
              </Button>
              {cartItems.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isClearingCart || isCheckingOut}
                  onClick={handleClearCart}
                  className="gap-2 text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Xóa giỏ</span>
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="pt-6">
            {isLoadingCart && cartItems.length === 0 ? (
              <div className="flex items-center justify-center py-6 text-slate-500 gap-2 text-sm">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Đang tải giỏ hàng từ Redis...</span>
              </div>
            ) : cartItems.length === 0 ? (
              <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                Giỏ hàng đang trống. Chọn một mẫu thiết bị phía trên và nhấn{" "}
                <span className="font-semibold text-blue-700">Thêm vào giỏ hàng</span> để gom nhiều
                mục trong cùng một đơn.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-4 py-3">Thiết bị</th>
                        <th className="px-4 py-3">Xưởng dự kiến</th>
                        <th className="px-4 py-3 text-right">Số lượng</th>
                        <th className="px-4 py-3 text-right">Đơn giá</th>
                        <th className="px-4 py-3 text-right">Tạm tính</th>
                        <th className="px-4 py-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cartItems.map((item) => {
                        const matchedProduct = productByName.get(item.templateName);
                        const allocations = item.allocations ?? [];
                        return (
                          <tr key={item.itemKey} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <ProductImage
                                  imageUrl={matchedProduct?.imageUrl}
                                  alt={item.templateName}
                                  category={matchedProduct?.category}
                                  className="h-10 w-12 rounded-md border border-slate-200 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-semibold text-slate-800">
                                    {item.templateName}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    Hạn giao tối đa: {item.maxLeadTimeDays} ngày
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              {item.split && (
                                <span className="inline-flex items-center rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 text-[11px] font-semibold mb-1">
                                  Tách {allocations.length} xưởng
                                </span>
                              )}
                              <div className="space-y-0.5">
                                {allocations.map((alloc) => (
                                  <div key={alloc.skuId} className="text-xs text-slate-700">
                                    <span className="font-medium">{alloc.supplierName}</span>:{" "}
                                    {alloc.allocatedQuantity} đv ({alloc.leadTimeDays}d)
                                  </div>
                                ))}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-slate-800">
                              {item.quantity}
                            </td>
                            <td className="px-4 py-3.5 text-right text-slate-700">
                              <div>{formatCurrency(item.estimatedAverageUnitCost)}</div>
                              {item.split && (
                                <div className="text-[11px] text-slate-400">bình quân</div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-indigo-700">
                              {formatCurrency(item.estimatedTotalCost)}
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={removingKey === item.itemKey || isCheckingOut}
                                onClick={() => handleRemoveCartItem(item.itemKey)}
                                className="text-red-600 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              >
                                {removingKey === item.itemKey ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Trash2 className="h-4 w-4" />
                                )}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="text-slate-700">
                    <span className="text-sm text-slate-500">Tổng dự kiến toàn giỏ: </span>
                    <span className="text-xl font-extrabold text-indigo-700">
                      {formatCurrency(cartEstimatedTotal)}
                    </span>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    disabled={isCheckingOut}
                    onClick={handleCheckoutCart}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 cursor-pointer"
                  >
                    {isCheckingOut ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <ShoppingCart className="mr-2 h-4 w-4" />
                    )}
                    {isCheckingOut ? "Đang chốt đơn..." : "Chốt đơn toàn bộ giỏ"}
                  </Button>
                </div>
              </>
            )}

            <MessageBanner message={cartMessage} />
          </CardContent>
        </Card>
      )}

      {/* Bảng theo dõi lịch sử đơn hàng (Order + Order_Items) */}
      <Card className="bg-white border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-700 rounded-lg">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-xl text-slate-800">Lịch sử Đơn hàng của tôi</CardTitle>
              <p className="text-sm text-slate-500 mt-0.5">
                Theo dõi từng mục gia công; bạn có thể hủy mục hàng khi còn ở trạng thái Chờ xác nhận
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
          <MessageBanner message={orderMessage} />

          {!isCustomer ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-sm text-slate-600 mt-2">
              Bạn đang xem ở chế độ khách vãng lai. Hãy đăng nhập bằng tài khoản{" "}
              <span className="font-semibold text-blue-700">Khách hàng (ROLE_CUSTOMER)</span> để xem
              báo giá, dùng giỏ hàng Redis, đặt sản xuất và theo dõi đơn hàng.
            </div>
          ) : isLoadingOrders && myOrders.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-slate-500 gap-2 text-sm">
              <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
              <span>Đang tải danh sách đơn hàng...</span>
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500 mt-4">
              Bạn chưa có đơn đặt sản xuất nào. Hãy chọn một mẫu thiết bị phía trên để bắt đầu.
            </div>
          ) : (
            <div className="space-y-5 mt-4">
              {myOrders.map((order) => {
                const items = order.items ?? [];
                const templateCounts = items.reduce<Record<number, number>>((acc, i) => {
                  acc[i.templateId] = (acc[i.templateId] ?? 0) + 1;
                  return acc;
                }, {});

                return (
                  <div
                    key={order.orderId}
                    className="rounded-xl border border-slate-200 overflow-hidden bg-white"
                  >
                    {/* Header đơn hàng cha */}
                    <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 px-5 py-3.5 border-b border-slate-200">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold text-slate-900 text-base">
                          Đơn #{order.orderId}
                        </span>
                        <StatusBadge status={order.status} />
                        <span className="text-xs text-slate-500">
                          Tạo lúc: {formatDateTime(order.createdAt)}
                        </span>
                      </div>
                      <div className="text-sm">
                        <span className="text-slate-500">Tổng hiệu lực: </span>
                        <span className="font-extrabold text-blue-700">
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
                            <th className="px-4 py-2.5">Xưởng gia công</th>
                            <th className="px-4 py-2.5 text-right">SL</th>
                            <th className="px-4 py-2.5 text-right">Đơn giá</th>
                            <th className="px-4 py-2.5 text-right">Thành tiền</th>
                            <th className="px-4 py-2.5">Trạng thái</th>
                            <th className="px-4 py-2.5 text-right">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {items.map((item) => {
                            const isCancelled = item.itemStatus === "CANCELLED";
                            const canCancel = item.itemStatus === "PENDING";
                            const isSplitItem = templateCounts[item.templateId] > 1;
                            const orderProduct = catalogCache[item.templateId];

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
                                  <div className="flex items-center gap-3">
                                    <ProductImage
                                      imageUrl={orderProduct?.imageUrl}
                                      alt={item.templateName ?? `Mẫu #${item.templateId}`}
                                      category={item.category ?? orderProduct?.category}
                                      className={`h-10 w-12 rounded-md border border-slate-200 shrink-0 ${
                                        isCancelled ? "opacity-50 grayscale" : ""
                                      }`}
                                    />
                                    <div className="min-w-0">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span
                                          className={`font-semibold ${
                                            isCancelled
                                              ? "line-through text-slate-400"
                                              : "text-slate-800"
                                          }`}
                                        >
                                          {item.templateName ?? `Mẫu #${item.templateId}`}
                                        </span>
                                        {isSplitItem && (
                                          <span className="inline-flex items-center rounded bg-amber-100 text-amber-800 px-1.5 py-0.5 text-[10px] font-semibold">
                                            Tách lô
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-xs text-slate-500">
                                        {item.category ?? "—"}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-medium">
                                    {item.supplierName ?? `SKU #${item.skuId}`}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    Giao: {item.leadTimeDays ?? "—"} / {item.maxLeadTimeDays} ngày
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-right font-medium">
                                  {item.quantity}
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {formatCurrency(item.unitCost)}
                                </td>
                                <td
                                  className={`px-4 py-3 text-right font-semibold ${
                                    isCancelled
                                      ? "line-through text-slate-400"
                                      : "text-blue-700"
                                  }`}
                                >
                                  {formatCurrency(item.subtotal)}
                                </td>
                                <td className="px-4 py-3">
                                  <StatusBadge status={item.itemStatus} />
                                </td>
                                <td className="px-4 py-3 text-right">
                                  {canCancel ? (
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={cancellingItemId === item.itemId}
                                      onClick={() => handleCancelOrderItem(item)}
                                      className="text-red-600 border-red-200 hover:bg-red-50 gap-1 cursor-pointer"
                                    >
                                      {cancellingItemId === item.itemId ? (
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <XCircle className="h-3.5 w-3.5" />
                                      )}
                                      <span>Hủy</span>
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
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}