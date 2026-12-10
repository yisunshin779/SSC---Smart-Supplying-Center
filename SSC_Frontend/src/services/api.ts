import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8080/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const getAvailableProducts = () => {
  return api.get("/products");
};

export const placeOrder = (
  templateId: number,
  quantity: number,
  maxLeadTime: number
) => {
  return api.post("/orders/place", null, {
    params: { templateId, quantity, maxLeadTime },
  });
};

export const getMyOrders = () => {
  return api.get("/orders/my-orders");
};

export const getSupplierOrders = () => {
  return api.get("/orders/supplier");
};

export const completeOrder = (orderId: number) => {
  return api.put(`/orders/${orderId}/complete`);
};

export const getAllAdminOrders = () => {
  return api.get("/admin/orders");
};

export const getAllAdminSkus = () => {
  return api.get("/admin/skus");
};

export const createProductTemplate = (data: {
  templateName: string;
  category: string;
  baseSpecs: string;
}) => {
  return api.post("/admin/products", data);
};

export const createSupplierSku = (data: {
  templateId: number;
  supplierName: string;
  supplierUsername: string;
  baseCost: number;
  availableStock: number;
  leadTimeDays: number;
}) => {
  return api.post("/admin/skus", data);
};

export const restockSupplierSku = (skuId: number, addStock: number) => {
  return api.put(`/admin/skus/${skuId}/restock`, null, {
    params: { addStock },
  });
};

export default api;