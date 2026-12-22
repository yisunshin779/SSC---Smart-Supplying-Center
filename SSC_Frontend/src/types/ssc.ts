export type OrderStatus = "PENDING" | "IN_PRODUCTION" | "COMPLETED" | "CANCELLED";

export interface ProductTemplate {
  templateId: number;
  templateName: string;
  category: string;
  baseSpecs: string | null;
  imageUrl?: string | null;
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

export interface QuoteAllocationDTO {
  skuId: number;
  supplierName: string;
  allocatedQuantity: number;
  leadTimeDays: number;
  availableStock: number;
  unitCost: number;
  subtotal: number;
}

export interface QuotePreviewDTO {
  templateId: number;
  templateName: string;
  category: string;
  quantity: number;
  maxLeadTimeDays: number;
  split: boolean;
  estimatedLeadTimeDays: number;
  totalAvailableStock: number;
  averageUnitCost: number;
  totalCost: number;
  allocations: QuoteAllocationDTO[];
}

export interface CartItemDTO {
  itemKey: string; // "{templateId}:{maxLeadTimeDays}"
  templateId: number;
  templateName: string;
  category: string;
  quantity: number;
  maxLeadTimeDays: number;
  split: boolean;
  estimatedLeadTimeDays: number;
  estimatedAverageUnitCost: number;
  estimatedTotalCost: number;
  allocations: QuoteAllocationDTO[];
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

export interface SupplierCatalogSkuDTO {
  skuId: number;
  templateId: number;
  templateName: string | null;
  category: string | null;
  baseSpecs: string | null;
  supplierName: string;
  supplierUsername: string | null;
  baseCost: number;
  availableStock: number;
  inProductionStock: number;
  leadTimeDays: number;
  imageUrl?: string | null;
  templateImageUrl?: string | null;
}

export interface SupplierSkuCreateDTO {
  templateId: number;
  supplierName?: string;
  baseCost: number;
  availableStock: number;
  leadTimeDays: number;
  imageUrl?: string | null;
}

export interface SupplierProductCreateDTO {
  templateName: string;
  category: string;
  baseSpecs: string;
  supplierName?: string;
  baseCost: number;
  availableStock: number;
  leadTimeDays: number;
  imageUrl?: string | null;
}

export interface SupplierSkuUpdateDTO {
  baseCost: number;
  leadTimeDays: number;
}