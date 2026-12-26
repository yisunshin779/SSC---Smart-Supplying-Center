import axios from "axios";
import type {
  CartItemDTO,
  OrderItemResponseDTO,
  OrderResponseDTO,
  ProductTemplate,
  QuotePreviewDTO,
  QuoteRequestDTO,
  SupplierCatalogSkuDTO,
  SupplierProductCreateDTO,
  SupplierSKU,
  SupplierSkuCreateDTO,
  SupplierSkuUpdateDTO,
} from "../types/ssc";

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8080/api"
).replace(/\/+$/, "");

const api = axios.create({
  baseURL: API_BASE_URL,
});

const API_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, "");

// /images/... lấy từ public của Frontend; /uploads/... trỏ về Backend origin (dev/Vercel) hoặc cùng origin (Caddy/Nginx)
export const resolveProductImageUrl = (imageUrl?: string | null): string | null => {
  if (!imageUrl || !imageUrl.trim()) return null;
  const trimmed = imageUrl.trim();
  if (trimmed.startsWith("/uploads/")) {
    return `${API_ORIGIN}${trimmed}`;
  }
  return trimmed;
};

export const uploadProductImage = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return api.post<{ imageUrl: string }>("/supplier/catalog/images", formData);
};

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Đọc thông báo lỗi từ cả chuỗi thuần (AdminController) lẫn JSON { message } (ResponseStatusException)
export const getApiErrorMessage = (
  err: unknown,
  fallback = "Đã xảy ra lỗi, vui lòng thử lại."
): string => {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data;
    if (typeof data === "string" && data.trim()) {
      return data;
    }
    if (data && typeof data === "object") {
      const payload = data as { message?: unknown; error?: unknown };
      if (typeof payload.message === "string" && payload.message.trim()) {
        return payload.message;
      }
      if (typeof payload.error === "string" && payload.error.trim()) {
        return payload.error;
      }
    }
    if (err.message) {
      return err.message;
    }
  }
  return fallback;
};

// --- 1. Danh mục thiết bị & lọc (Redis Cache) ---
export const getAvailableProducts = (q?: string, category?: string) => {
  const params: Record<string, string> = {};
  if (q && q.trim()) params.q = q.trim();
  if (category && category.trim() && category.toLowerCase() !== "all") {
    params.category = category.trim();
  }
  return api.get<ProductTemplate[]>("/products", { params });
};

export const getProductCategories = () => {
  return api.get<string[]>("/products/categories");
};

// --- 2. Xem trước báo giá & Giỏ hàng tạm trên Redis (ROLE_CUSTOMER) ---
export const previewOrder = (data: QuoteRequestDTO) => {
  return api.post<QuotePreviewDTO>("/orders/preview", data);
};

export const getCart = () => {
  return api.get<CartItemDTO[]>("/cart");
};

export const addCartItem = (data: QuoteRequestDTO) => {
  return api.post<CartItemDTO>("/cart/items", data);
};

export const removeCartItem = (itemKey: string) => {
  return api.delete<void>(`/cart/items/${encodeURIComponent(itemKey)}`);
};

export const clearCart = () => {
  return api.delete<void>("/cart");
};

export const checkoutCart = () => {
  return api.post<OrderResponseDTO>("/cart/checkout");
};

// --- 3. Đơn hàng & Vòng đời Order_Items ---
export const placeOrder = (data: QuoteRequestDTO) => {
  return api.post<OrderResponseDTO>("/orders", data);
};

export const getMyOrders = () => {
  return api.get<OrderResponseDTO[]>("/orders/my");
};

export const cancelCustomerOrderItem = (itemId: number) => {
  return api.put<OrderItemResponseDTO>(`/orders/items/${itemId}/cancel`);
};

// Nhà cung ứng (ROLE_SUPPLIER)
export const getSupplierOrders = () => {
  return api.get<OrderItemResponseDTO[]>("/orders/supplier");
};

export const startSupplierOrderItem = (itemId: number) => {
  return api.put<OrderItemResponseDTO>(`/orders/supplier/items/${itemId}/start`);
};

export const completeSupplierOrderItem = (itemId: number) => {
  return api.put<OrderItemResponseDTO>(`/orders/supplier/items/${itemId}/complete`);
};

export const rejectSupplierOrderItem = (itemId: number) => {
  return api.put<OrderItemResponseDTO>(`/orders/supplier/items/${itemId}/reject`);
};

// --- 4. Quản trị (ROLE_ADMIN) ---
export const getAllAdminOrders = () => {
  return api.get<OrderResponseDTO[]>("/admin/orders");
};

export const cancelAdminOrderItem = (itemId: number) => {
  return api.put<OrderItemResponseDTO>(`/admin/orders/items/${itemId}/cancel`);
};

export const getAllAdminSkus = () => {
  return api.get<SupplierSKU[]>("/admin/skus");
};

export const createProductTemplate = (data: {
  templateName: string;
  category: string;
  baseSpecs: string;
}) => {
  return api.post<ProductTemplate>("/admin/products", data);
};

export const createSupplierSku = (data: {
  templateId: number;
  supplierName: string;
  supplierUsername?: string | null;
  baseCost: number;
  availableStock: number;
  leadTimeDays: number;
}) => {
  return api.post<SupplierSKU>("/admin/skus", data);
};

export const restockSupplierSku = (skuId: number, addStock: number) => {
  return api.put<SupplierSKU>(`/admin/skus/${skuId}/restock`, null, {
    params: { addStock },
  });
};

export const getMyCatalogSkus = () => {
  return api.get<SupplierCatalogSkuDTO[]>("/supplier/catalog/skus");
};

export const registerMySku = (data: SupplierSkuCreateDTO) => {
  return api.post<SupplierCatalogSkuDTO>("/supplier/catalog/skus", data);
};

export const createMyProductAndSku = (data: SupplierProductCreateDTO) => {
  return api.post<SupplierCatalogSkuDTO>("/supplier/catalog/products", data);
};

export const updateMySkuTerms = (skuId: number, data: SupplierSkuUpdateDTO) => {
  return api.put<SupplierCatalogSkuDTO>(`/supplier/catalog/skus/${skuId}`, data);
};

export const adjustMySkuStock = (skuId: number, delta: number) => {
  return api.put<SupplierCatalogSkuDTO>(`/supplier/catalog/skus/${skuId}/stock`, null, {
    params: { delta },
  });
};

export const pauseMySku = (skuId: number) => {
  return api.put<SupplierCatalogSkuDTO>(`/supplier/catalog/skus/${skuId}/pause`);
};

export const updateMySkuImage = (skuId: number, imageUrl: string) =>
  api.put<SupplierCatalogSkuDTO>(`/supplier/catalog/skus/${skuId}/image`, { imageUrl });

export const deleteMySkuImage = (skuId: number) =>
  api.delete<SupplierCatalogSkuDTO>(`/supplier/catalog/skus/${skuId}/image`);

export default api;