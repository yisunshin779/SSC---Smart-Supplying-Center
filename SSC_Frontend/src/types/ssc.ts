export type OrderStatus = "PENDING" | "IN_PRODUCTION" | "COMPLETED" | "CANCELLED";

export interface ProductTemplate {
  templateId: number;
  templateName: string;
  category: string;
  baseSpecs: string | null;
}

export interface SupplierSKU {
  skuId: number;
  templateId: number;
  supplierName: string;
  supplierUsername: string | null;
  baseCost: number;
  availableStock: number;
  inProductionStock: number;
  leadTimeDays: number;
}

export interface QuoteRequestDTO {
  templateId: number;
  quantity: number;
  maxLeadTimeDays: number;
}

export interface QuotePreviewDTO {
  templateId: number;
  templateName: string;
  category: string;
  skuId: number;
  supplierName: string;
  quantity: number;
  maxLeadTimeDays: number;
  leadTimeDays: number;
  availableStock: number;
  unitCost: number;
  totalCost: number;
}

export interface CartItemDTO {
  itemKey: string; // "{templateId}:{maxLeadTimeDays}"
  templateId: number;
  templateName: string;
  category: string;
  quantity: number;
  maxLeadTimeDays: number;
  estimatedSkuId: number;
  estimatedSupplierName: string;
  estimatedLeadTimeDays: number;
  estimatedUnitCost: number;
  estimatedTotalCost: number;
}

export interface OrderItemResponseDTO {
  itemId: number;
  orderId: number;
  orderStatus: OrderStatus | null;
  orderCreatedAt: string | null;
  customerUsername: string | null;
  skuId: number;
  templateId: number;
  templateName: string | null;
  category: string | null;
  supplierName: string | null;
  supplierUsername: string | null;
  leadTimeDays: number | null;
  maxLeadTimeDays: number;
  quantity: number;
  unitCost: number;
  subtotal: number;
  itemStatus: OrderStatus;
  updatedAt: string;
}

export interface OrderResponseDTO {
  orderId: number;
  customerId: number;
  customerUsername: string | null;
  totalCost: number;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemResponseDTO[];
}