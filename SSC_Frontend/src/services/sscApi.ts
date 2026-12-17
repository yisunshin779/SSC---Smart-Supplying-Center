import axios from "axios";
import api from "./api"; // Đổi thành { api } nếu api.ts dùng named export
import type {
  CartItemDTO,
  OrderItemResponseDTO,
  OrderResponseDTO,
  ProductTemplate,
  QuotePreviewDTO,
  QuoteRequestDTO,
  SupplierSKU,
} from "../types/ssc";

// Xử lý cả chuỗi thuần (AdminController trả 400 string) lẫn JSON { message } (ResponseStatusException)
export function getApiErrorMessage(err: unknown, fallback = "Đã xảy ra lỗi, vui lòng thử lại."): string {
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
}

// --- 1. Danh mục sản phẩm (Redis Cache) ---
export const productApi = {
  list: async (q?: string, category?: string): Promise<ProductTemplate[]> => {
    const params: Record<string, string> = {};
    if (q && q.trim()) params.q = q.trim();
    if (category && category.trim() && category.toLowerCase() !== "all") {
      params.category = category.trim();
    }
    const { data } = await api.get<ProductTemplate[]>("/api/products", { params });
    return data;
  },

  categories: async (): Promise<string[]> => {
    const { data } = await api.get<string[]>("/api/products/categories");
    return data;
  },
};

// --- 2. Giỏ hàng tạm trên Redis (ROLE_CUSTOMER) ---
export const cartApi = {
  get: async (): Promise<CartItemDTO[]> => {
    const { data } = await api.get<CartItemDTO[]>("/api/cart");
    return data;
  },

  addItem: async (payload: QuoteRequestDTO): Promise<CartItemDTO> => {
    const { data } = await api.post<CartItemDTO>("/api/cart/items", payload);
    return data;
  },

  removeItem: async (itemKey: string): Promise<void> => {
    await api.delete(`/api/cart/items/${encodeURIComponent(itemKey)}`);
  },

  clear: async (): Promise<void> => {
    await api.delete("/api/cart");
  },

  checkout: async (): Promise<OrderResponseDTO> => {
    const { data } = await api.post<OrderResponseDTO>("/api/cart/checkout");
    return data;
  },
};

// --- 3. Đơn hàng & Vòng đời Order_Items ---
export const orderApi = {
  preview: async (payload: QuoteRequestDTO): Promise<QuotePreviewDTO> => {
    const { data } = await api.post<QuotePreviewDTO>("/api/orders/preview", payload);
    return data;
  },

  placeDirect: async (payload: QuoteRequestDTO): Promise<OrderResponseDTO> => {
    const { data } = await api.post<OrderResponseDTO>("/api/orders", payload);
    return data;
  },

  myOrders: async (): Promise<OrderResponseDTO[]> => {
    const { data } = await api.get<OrderResponseDTO[]>("/api/orders/my");
    return data;
  },

  cancelItemByCustomer: async (itemId: number): Promise<OrderItemResponseDTO> => {
    const { data } = await api.put<OrderItemResponseDTO>(`/api/orders/items/${itemId}/cancel`);
    return data;
  },

  // Nhà cung ứng (ROLE_SUPPLIER)
  supplierItems: async (): Promise<OrderItemResponseDTO[]> => {
    const { data } = await api.get<OrderItemResponseDTO[]>("/api/orders/supplier");
    return data;
  },

  startItem: async (itemId: number): Promise<OrderItemResponseDTO> => {
    const { data } = await api.put<OrderItemResponseDTO>(`/api/orders/supplier/items/${itemId}/start`);
    return data;
  },

  completeItem: async (itemId: number): Promise<OrderItemResponseDTO> => {
    const { data } = await api.put<OrderItemResponseDTO>(`/api/orders/supplier/items/${itemId}/complete`);
    return data;
  },

  rejectItem: async (itemId: number): Promise<OrderItemResponseDTO> => {
    const { data } = await api.put<OrderItemResponseDTO>(`/api/orders/supplier/items/${itemId}/reject`);
    return data;
  },
};

// --- 4. Quản trị (ROLE_ADMIN) ---
export const adminApi = {
  orders: async (): Promise<OrderResponseDTO[]> => {
    const { data } = await api.get<OrderResponseDTO[]>("/api/admin/orders");
    return data;
  },

  cancelItem: async (itemId: number): Promise<OrderItemResponseDTO> => {
    const { data } = await api.put<OrderItemResponseDTO>(`/api/admin/orders/items/${itemId}/cancel`);
    return data;
  },

  skus: async (): Promise<SupplierSKU[]> => {
    const { data } = await api.get<SupplierSKU[]>("/api/admin/skus");
    return data;
  },

  createProduct: async (payload: Omit<ProductTemplate, "templateId">): Promise<ProductTemplate> => {
    const { data } = await api.post<ProductTemplate>("/api/admin/products", payload);
    return data;
  },

  createSku: async (payload: Omit<SupplierSKU, "skuId" | "inProductionStock">): Promise<SupplierSKU> => {
    const { data } = await api.post<SupplierSKU>("/api/admin/skus", payload);
    return data;
  },

  restockSku: async (skuId: number, addStock: number): Promise<SupplierSKU> => {
    const { data } = await api.put<SupplierSKU>(`/api/admin/skus/${skuId}/restock`, null, {
      params: { addStock },
    });
    return data;
  },
};