import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { FormEvent } from "react";
import axios from "axios";
import {
  getAvailableProducts,
  getMyCatalogSkus,
  registerMySku,
  createMyProductAndSku,
  updateMySkuTerms,
  updateMySkuImage,
  deleteMySkuImage,
  adjustMySkuStock,
  pauseMySku,
  uploadProductImage,
  getApiErrorMessage,
} from "../services/api";
import type { ProductTemplate, SupplierCatalogSkuDTO } from "../types/ssc";
import ProductImage from "./ProductImage";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  PackagePlus,
  Factory,
  Layers,
  Plus,
  Pencil,
  Save,
  X,
  PauseCircle,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ImagePlus,
  Trash2,
} from "lucide-react";

type SupplierCatalogTabProps = {
  onSupplierNameResolved?: (name: string) => void;
};

type BannerMessage = {
  type: "success" | "error" | "";
  text: string;
};

type RowAction = "terms" | "stock" | "pause" | "image";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const formatCurrency = (value?: number | null) =>
  `${(Number(value) || 0).toLocaleString("vi-VN")} ₫`;

export default function SupplierCatalogTab({
  onSupplierNameResolved,
}: SupplierCatalogTabProps) {
  const [allProducts, setAllProducts] = useState<ProductTemplate[]>([]);
  const [mySkus, setMySkus] = useState<SupplierCatalogSkuDTO[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [message, setMessage] = useState<BannerMessage>({ type: "", text: "" });

  // Form 1: Đăng ký mẫu thiết bị có sẵn trên sàn
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | "">("");
  const [regSupplierName, setRegSupplierName] = useState("");
  const [regImageUrl, setRegImageUrl] = useState("");
  const [isUploadingRegImage, setIsUploadingRegImage] = useState(false);
  const [regBaseCost, setRegBaseCost] = useState("15000000");
  const [regStock, setRegStock] = useState("50");
  const [regLeadTime, setRegLeadTime] = useState("10");
  const [isRegistering, setIsRegistering] = useState(false);
  const regFileInputRef = useRef<HTMLInputElement | null>(null);

  // Form 2: Đề xuất/đăng mẫu thiết bị mới + tạo luôn SKU khởi tạo
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Laptop");
  const [newSpecs, setNewSpecs] = useState("");
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newBaseCost, setNewBaseCost] = useState("15000000");
  const [newStock, setNewStock] = useState("50");
  const [newLeadTime, setNewLeadTime] = useState("10");
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Input file ẩn cho từng dòng SKU trong bảng
  const rowFileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Trạng thái sửa trực tiếp giá / hạn giao trên từng dòng
  const [editingSkuId, setEditingSkuId] = useState<number | null>(null);
  const [editBaseCost, setEditBaseCost] = useState("");
  const [editLeadTime, setEditLeadTime] = useState("");

  // Ô nhập độ lệch tồn kho tùy chỉnh theo từng SKU
  const [customDeltaBySku, setCustomDeltaBySku] = useState<Record<number, string>>({});

  // Khóa nút theo đúng dòng đang gọi API
  const [busyRow, setBusyRow] = useState<{ skuId: number; action: RowAction } | null>(null);

  const fetchCatalog = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prodRes, skuRes] = await Promise.all([
        getAvailableProducts(),
        getMyCatalogSkus(),
      ]);

      const prodList = Array.isArray(prodRes.data) ? prodRes.data : [];
      const skuList = Array.isArray(skuRes.data) ? skuRes.data : [];
      setAllProducts(prodList);
      setMySkus(skuList);

      const resolvedName = skuList.find((s) => s.supplierName?.trim())?.supplierName;
      if (resolvedName && onSupplierNameResolved) {
        onSupplierNameResolved(resolvedName);
      }

      const registeredIds = new Set(skuList.map((s) => s.templateId));
      const unregistered = prodList.filter((p) => !registeredIds.has(p.templateId));
      setSelectedTemplateId((prev) => {
        if (prev !== "" && unregistered.some((p) => p.templateId === prev)) {
          return prev;
        }
        return unregistered.length > 0 ? unregistered[0].templateId : "";
      });
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể tải danh mục sản phẩm và kho của xưởng."),
      });
    } finally {
      setIsLoading(false);
    }
  }, [onSupplierNameResolved]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const availableTemplates = useMemo(() => {
    const registeredIds = new Set(mySkus.map((s) => s.templateId));
    return allProducts.filter((p) => !registeredIds.has(p.templateId));
  }, [allProducts, mySkus]);

  const selectedTemplate = useMemo(
    () => availableTemplates.find((p) => p.templateId === selectedTemplateId) ?? null,
    [availableTemplates, selectedTemplateId]
  );

  const needsSupplierName = mySkus.length === 0;
  const totalAvailable = mySkus.reduce((sum, s) => sum + (Number(s.availableStock) || 0), 0);
  const totalInProduction = mySkus.reduce(
    (sum, s) => sum + (Number(s.inProductionStock) || 0),
    0
  );
  const pausedCount = mySkus.filter((s) => (Number(s.availableStock) || 0) === 0).length;

  type SkuValidationResult =
  | { ok: false; error: string }
  | { ok: true; cost: number; stock: number; lead: number };

const validateSkuNumbers = (
  costRaw: string,
  stockRaw: string,
  leadRaw: string
): SkuValidationResult => {
  const cost = Number(costRaw);
  const stock = Number(stockRaw);
  const lead = Number(leadRaw);

  if (!Number.isFinite(cost) || cost <= 0) {
    return { ok: false, error: "Đơn giá gia công phải lớn hơn 0." };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: "Tồn kho khởi tạo phải là số nguyên lớn hơn hoặc bằng 0." };
  }
  if (!Number.isInteger(lead) || lead < 1) {
    return { ok: false, error: "Thời gian giao hàng phải là số nguyên tối thiểu 1 ngày." };
  }
  return { ok: true, cost, stock, lead };
};

  const validateAndUploadFile = async (file: File): Promise<string | null> => {
    if (file.type && !ALLOWED_IMAGE_TYPES.has(file.type)) {
      setMessage({
        type: "error",
        text: "Chỉ chấp nhận file ảnh định dạng PNG, JPEG hoặc WebP.",
      });
      return null;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setMessage({
        type: "error",
        text: "Dung lượng ảnh tối đa là 5MB.",
      });
      return null;
    }

    const res = await uploadProductImage(file);
    return res.data.imageUrl;
  };

  const resetInputEl = (el: HTMLInputElement | null) => {
    if (el) el.value = "";
  };

  const handleClearRegImage = () => {
    setRegImageUrl("");
    resetInputEl(regFileInputRef.current);
  };

  const handleUploadRegImage = async (file: File | null) => {
    if (!file) return;
    setIsUploadingRegImage(true);
    setMessage({ type: "", text: "" });
    try {
      const uploadedUrl = await validateAndUploadFile(file);
      if (uploadedUrl) {
        setRegImageUrl(uploadedUrl);
        setMessage({
          type: "success",
          text: "Đã tải ảnh riêng cho đăng ký SKU.",
        });
      }
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Không thể tải ảnh lên (chỉ nhận PNG/JPEG/WebP ≤ 5MB)."
        ),
      });
    } finally {
      setIsUploadingRegImage(false);
      resetInputEl(regFileInputRef.current);
    }
  };

  const handleClearNewImage = () => {
    setNewImageUrl("");
    resetInputEl(fileInputRef.current);
  };

  const handleUploadNewImage = async (file: File | null) => {
    if (!file) return;
    setIsUploadingImage(true);
    setMessage({ type: "", text: "" });
    try {
      const uploadedUrl = await validateAndUploadFile(file);
      if (uploadedUrl) {
        setNewImageUrl(uploadedUrl);
        setMessage({
          type: "success",
          text: "Đã tải ảnh sản phẩm lên máy chủ.",
        });
      }
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(
          error,
          "Không thể tải ảnh lên (chỉ nhận PNG/JPEG/WebP ≤ 5MB)."
        ),
      });
    } finally {
      setIsUploadingImage(false);
      resetInputEl(fileInputRef.current);
    }
  };

  const handleRowImageUpload = async (sku: SupplierCatalogSkuDTO, file: File | null) => {
    if (!file) return;
    setBusyRow({ skuId: sku.skuId, action: "image" });
    setMessage({ type: "", text: "" });
    try {
      const uploadedUrl = await validateAndUploadFile(file);
      if (!uploadedUrl) return;
      await updateMySkuImage(sku.skuId, uploadedUrl);
      setMessage({
        type: "success",
        text: `Đã cập nhật ảnh riêng cho SKU-${sku.skuId}.`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể cập nhật ảnh cho SKU này."),
      });
    } finally {
      setBusyRow(null);
      resetInputEl(rowFileInputRefs.current[sku.skuId] ?? null);
    }
  };

  const handleRowImageDelete = async (sku: SupplierCatalogSkuDTO) => {
    const confirmed = window.confirm(
      `Xóa ảnh riêng của SKU-${sku.skuId} (${sku.templateName ?? `Mẫu #${sku.templateId}`})?`
    );
    if (!confirmed) return;

    setBusyRow({ skuId: sku.skuId, action: "image" });
    setMessage({ type: "", text: "" });
    try {
      await deleteMySkuImage(sku.skuId);
      setMessage({
        type: "success",
        text: `Đã xóa ảnh riêng của SKU-${sku.skuId}.`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể xóa ảnh của SKU này."),
      });
    } finally {
      setBusyRow(null);
    }
  };

  const handleRegisterExisting = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (selectedTemplateId === "") return;

    const checked = validateSkuNumbers(regBaseCost, regStock, regLeadTime);
    if (!checked.ok) {
        setMessage({ type: "error", text: checked.error });
        return;
    }

    setIsRegistering(true);
    setMessage({ type: "", text: "" });
    try {
      const trimmedSupplierName = regSupplierName.trim();
      const trimmedImageUrl = regImageUrl.trim();
      const res = await registerMySku({
        templateId: Number(selectedTemplateId),
        ...(trimmedImageUrl ? { imageUrl: trimmedImageUrl } : {}),
        ...(needsSupplierName && trimmedSupplierName
          ? { supplierName: trimmedSupplierName }
          : {}),
        baseCost: checked.cost,
        availableStock: checked.stock,
        leadTimeDays: checked.lead,
      });
      handleClearRegImage();
      setMessage({
        type: "success",
        text: `Đã đăng ký cung ứng "${res.data.templateName ?? `Mẫu #${res.data.templateId}`}" (SKU-${res.data.skuId}).`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể đăng ký cung ứng mẫu thiết bị này."),
      });
      if (axios.isAxiosError(error) && error.response?.status === 409) {
        await fetchCatalog();
      }
    } finally {
      setIsRegistering(false);
    }
  };

  const handleCreateProduct = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedCategory = newCategory.trim();
    if (!trimmedName || !trimmedCategory) {
      setMessage({
        type: "error",
        text: "Tên thiết bị và danh mục không được để trống.",
      });
      return;
    }

    const checked = validateSkuNumbers(newBaseCost, newStock, newLeadTime);
    if (!checked.ok) {
      setMessage({ type: "error", text: checked.error });
      return;
    }

    setIsCreatingProduct(true);
    setMessage({ type: "", text: "" });
    try {
      const trimmedSupplierName = newSupplierName.trim();
      const trimmedImageUrl = newImageUrl.trim();
      const res = await createMyProductAndSku({
        templateName: trimmedName,
        category: trimmedCategory,
        baseSpecs: newSpecs.trim(),
        ...(trimmedImageUrl ? { imageUrl: trimmedImageUrl } : {}),
        ...(needsSupplierName && trimmedSupplierName
          ? { supplierName: trimmedSupplierName }
          : {}),
        baseCost: checked.cost,
        availableStock: checked.stock,
        leadTimeDays: checked.lead,
      });
      setNewName("");
      setNewSpecs("");
      handleClearNewImage();
      setMessage({
        type: "success",
        text: `Đã đăng mẫu mới "${res.data.templateName ?? trimmedName}" (SKU-${res.data.skuId}) và làm mới cache Redis!`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể đăng mẫu thiết bị mới."),
      });
    } finally {
      setIsCreatingProduct(false);
    }
  };

  const startEditing = (sku: SupplierCatalogSkuDTO) => {
    setEditingSkuId(sku.skuId);
    setEditBaseCost(String(sku.baseCost));
    setEditLeadTime(String(sku.leadTimeDays));
    setMessage({ type: "", text: "" });
  };

  const cancelEditing = () => {
    setEditingSkuId(null);
    setEditBaseCost("");
    setEditLeadTime("");
  };

  const handleSaveTerms = async (sku: SupplierCatalogSkuDTO) => {
    const cost = Number(editBaseCost);
    const lead = Number(editLeadTime);
    if (!Number.isFinite(cost) || cost <= 0) {
      setMessage({ type: "error", text: "Đơn giá mới phải lớn hơn 0." });
      return;
    }
    if (!Number.isInteger(lead) || lead < 1) {
      setMessage({ type: "error", text: "Thời gian giao hàng phải là số nguyên tối thiểu 1 ngày." });
      return;
    }

    setBusyRow({ skuId: sku.skuId, action: "terms" });
    setMessage({ type: "", text: "" });
    try {
      await updateMySkuTerms(sku.skuId, { baseCost: cost, leadTimeDays: lead });
      cancelEditing();
      setMessage({
        type: "success",
        text: `Đã cập nhật đơn giá và hạn giao cho SKU-${sku.skuId} (tồn kho giữ nguyên).`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể cập nhật giá và thời gian giao hàng."),
      });
    } finally {
      setBusyRow(null);
    }
  };

  const handleAdjustStock = async (sku: SupplierCatalogSkuDTO, rawDelta: string | number) => {
    const delta = typeof rawDelta === "number" ? rawDelta : Number(rawDelta);
    if (!Number.isInteger(delta) || delta === 0) {
      setMessage({ type: "error", text: "Số lượng điều chỉnh tồn kho phải là số nguyên khác 0." });
      return;
    }

    setBusyRow({ skuId: sku.skuId, action: "stock" });
    setMessage({ type: "", text: "" });
    try {
      const res = await adjustMySkuStock(sku.skuId, delta);
      setCustomDeltaBySku((prev) => ({ ...prev, [sku.skuId]: "" }));
      const sign = delta > 0 ? `+${delta}` : `${delta}`;
      setMessage({
        type: "success",
        text: `Đã điều chỉnh tồn kho SKU-${sku.skuId} (${sign}) → khả dụng mới: ${res.data.availableStock}.`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể điều chỉnh tồn kho."),
      });
      if (axios.isAxiosError(error) && (error.response?.status === 409 || error.response?.status === 403)) {
        await fetchCatalog();
      }
    } finally {
      setBusyRow(null);
    }
  };

  const handlePauseSku = async (sku: SupplierCatalogSkuDTO) => {
    const confirmed = window.confirm(
      `Tạm ngừng cung ứng SKU-${sku.skuId} (${sku.templateName ?? `Mẫu #${sku.templateId}`})? Tồn kho khả dụng sẽ về 0; các mục đang sản xuất (${sku.inProductionStock}) vẫn giữ nguyên.`
    );
    if (!confirmed) return;

    setBusyRow({ skuId: sku.skuId, action: "pause" });
    setMessage({ type: "", text: "" });
    try {
      await pauseMySku(sku.skuId);
      setMessage({
        type: "success",
        text: `Đã tạm ngừng cung ứng SKU-${sku.skuId} (tồn khả dụng đã đưa về 0).`,
      });
      await fetchCatalog();
    } catch (error) {
      setMessage({
        type: "error",
        text: getApiErrorMessage(error, "Không thể tạm ngừng SKU này."),
      });
    } finally {
      setBusyRow(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Thẻ tổng quan danh mục xưởng */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">SKU đang quản lý</p>
              <p className="text-3xl font-bold text-slate-900 mt-1">{mySkus.length}</p>
            </div>
            <div className="p-3 bg-slate-100 text-slate-700 rounded-xl">
              <Layers className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Tổng tồn khả dụng</p>
              <p className="text-3xl font-bold text-emerald-600 mt-1">{totalAvailable}</p>
            </div>
            <div className="p-3 bg-emerald-100 text-emerald-700 rounded-xl">
              <Factory className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Đang sản xuất</p>
              <p className="text-3xl font-bold text-blue-600 mt-1">{totalInProduction}</p>
            </div>
            <div className="p-3 bg-blue-100 text-blue-700 rounded-xl">
              <PackagePlus className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-slate-200">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-500">Đang tạm ngừng</p>
              <p className="text-3xl font-bold text-amber-600 mt-1">{pausedCount}</p>
            </div>
            <div className="p-3 bg-amber-100 text-amber-700 rounded-xl">
              <PauseCircle className="h-6 w-6" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Thông báo thao tác */}
      {message.text && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 font-medium text-sm ${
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

      {/* 2 Form thêm năng lực cung ứng */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form 1: Đăng ký cung ứng mẫu đã có */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg text-slate-800 flex items-center gap-2">
              <Factory className="h-5 w-5 text-blue-600" />
              <span>Đăng ký cung ứng mẫu có sẵn</span>
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              Dùng chung mẫu trên sàn để tham gia cạnh tranh giá và tách đơn; có thể tải ảnh riêng cho lô của xưởng
            </p>
          </CardHeader>
          <CardContent className="pt-5">
            {availableTemplates.length === 0 ? (
              <div className="rounded-lg bg-slate-50 border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                Xưởng của bạn đã đăng ký toàn bộ mẫu thiết bị hiện có trên sàn.
              </div>
            ) : (
              <form onSubmit={handleRegisterExisting} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Mẫu thiết bị chưa đăng ký
                  </label>
                  <select
                    value={selectedTemplateId}
                    onChange={(e) =>
                      setSelectedTemplateId(e.target.value ? Number(e.target.value) : "")
                    }
                    className="mt-1 w-full h-10 rounded-md border border-slate-200 bg-white px-3 text-sm"
                  >
                    {availableTemplates.map((p) => (
                      <option key={p.templateId} value={p.templateId}>
                        #{p.templateId} — {p.templateName} ({p.category})
                      </option>
                    ))}
                  </select>

                  {selectedTemplate && (
                    <div className="mt-3 flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                      <ProductImage
                        imageUrl={selectedTemplate.imageUrl}
                        alt={selectedTemplate.templateName}
                        category={selectedTemplate.category}
                        className="h-12 w-16 rounded-md border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-800 truncate">
                          {selectedTemplate.templateName}
                        </div>
                        <div className="text-xs text-slate-500 line-clamp-2">
                          {selectedTemplate.baseSpecs || "—"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Upload ảnh riêng khi đăng ký mẫu có sẵn */}
                <div className="space-y-2">
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Ảnh riêng của xưởng (tùy chọn — PNG/JPG/WebP ≤ 5MB hoặc dán URL)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      placeholder="/uploads/products/... hoặc https://..."
                      value={regImageUrl}
                      onChange={(e) => setRegImageUrl(e.target.value)}
                    />
                    <Input
                      ref={regFileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={isUploadingRegImage}
                      onChange={(e) => handleUploadRegImage(e.target.files?.[0] ?? null)}
                      className="sm:w-56 cursor-pointer"
                    />
                  </div>

                  {isUploadingRegImage && (
                    <p className="flex items-center gap-1.5 text-xs text-blue-600 font-medium">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Đang tải ảnh lên máy chủ...</span>
                    </p>
                  )}

                  {regImageUrl.trim() && (
                    <div className="flex items-start gap-3 pt-1">
                      <ProductImage
                        imageUrl={regImageUrl}
                        alt="Xem trước ảnh riêng SKU"
                        category={selectedTemplate?.category}
                        className="aspect-[4/3] w-40 rounded-lg border border-slate-200 shrink-0"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={handleClearRegImage}
                        className="h-8 text-xs text-slate-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5 mr-1" />
                        Gỡ ảnh
                      </Button>
                    </div>
                  )}
                </div>

                {needsSupplierName && (
                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Tên hiển thị xưởng (tùy chọn, cho SKU đầu tiên)
                    </label>
                    <Input
                      placeholder="VD: Xưởng Cơ khí chính xác Hải Phòng"
                      value={regSupplierName}
                      onChange={(e) => setRegSupplierName(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Đơn giá (VNĐ)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      required
                      value={regBaseCost}
                      onChange={(e) => setRegBaseCost(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Tồn kho đầu
                    </label>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      required
                      value={regStock}
                      onChange={(e) => setRegStock(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase text-slate-600">
                      Hạn giao (ngày)
                    </label>
                    <Input
                      type="number"
                      min={1}
                      step={1}
                      required
                      value={regLeadTime}
                      onChange={(e) => setRegLeadTime(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isRegistering || isUploadingRegImage || selectedTemplateId === ""}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                >
                  {isRegistering ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  Đăng ký cung ứng
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Form 2: Tạo mẫu thiết bị mới + SKU khởi tạo */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="text-lg text-slate-800 flex items-center gap-2">
              <PackagePlus className="h-5 w-5 text-emerald-600" />
              <span>Đăng mẫu thiết bị mới</span>
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              Chỉ dùng cho dòng sản phẩm chưa có trên sàn; hệ thống sẽ chặn trùng tên tự động
            </p>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Tên thiết bị
                  </label>
                  <Input
                    required
                    placeholder="VD: SSC EdgeNode S3"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Danh mục
                  </label>
                  <Input
                    required
                    placeholder="VD: Máy chủ / Laptop"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase text-slate-600">
                  Thông số kỹ thuật chuẩn
                </label>
                <Input
                  placeholder="VD: Ryzen 9, 64GB ECC, Khung rack 1U"
                  value={newSpecs}
                  onChange={(e) => setNewSpecs(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase text-slate-600">
                  Ảnh sản phẩm (tùy chọn — tải PNG/JPG/WebP ≤ 5MB hoặc dán URL)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="/images/products/... hoặc https://..."
                    value={newImageUrl}
                    onChange={(e) => setNewImageUrl(e.target.value)}
                  />
                  <Input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    disabled={isUploadingImage}
                    onChange={(e) => handleUploadNewImage(e.target.files?.[0] ?? null)}
                    className="sm:w-56 cursor-pointer"
                  />
                </div>

                {isUploadingImage && (
                  <p className="flex items-center gap-1.5 text-xs text-blue-600 font-medium">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Đang tải ảnh lên máy chủ...</span>
                  </p>
                )}

                {newImageUrl.trim() && (
                  <div className="flex items-start gap-3 pt-1">
                    <ProductImage
                      imageUrl={newImageUrl}
                      alt="Xem trước ảnh thiết bị"
                      category={newCategory}
                      className="aspect-[4/3] w-40 rounded-lg border border-slate-200 shrink-0"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleClearNewImage}
                      className="h-8 text-xs text-slate-600 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5 mr-1" />
                      Gỡ ảnh
                    </Button>
                  </div>
                )}
              </div>

              {needsSupplierName && (
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Tên hiển thị xưởng (tùy chọn, cho SKU đầu tiên)
                  </label>
                  <Input
                    placeholder="VD: Xưởng Cơ khí chính xác Hải Phòng"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    className="mt-1"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Đơn giá (VNĐ)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    required
                    value={newBaseCost}
                    onChange={(e) => setNewBaseCost(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Tồn kho đầu
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold uppercase text-slate-600">
                    Hạn giao (ngày)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={newLeadTime}
                    onChange={(e) => setNewLeadTime(e.target.value)}
                    className="mt-1"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={isCreatingProduct || isUploadingImage}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
              >
                {isCreatingProduct ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Tạo mẫu & mở bán ngay
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Bảng quản lý SKU của riêng xưởng */}
      <Card className="bg-white border-slate-200 shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <CardTitle className="text-xl text-slate-800">
              Danh sách Sản phẩm & Tồn kho của xưởng
            </CardTitle>
            <p className="text-xs text-slate-500 mt-1">
              Mỗi SKU quản lý ảnh riêng độc lập; sửa giá/hạn giao tách biệt hoàn toàn với điều chỉnh tồn kho (+/− delta)
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading || busyRow !== null}
            onClick={fetchCatalog}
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
              <span>Đang tải danh sách SKU của xưởng...</span>
            </div>
          ) : mySkus.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
              Xưởng của bạn chưa đăng ký sản phẩm nào. Hãy dùng 2 biểu mẫu phía trên để bắt đầu.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Thiết bị & Ảnh riêng</th>
                    <th className="px-4 py-3 text-right">Đơn giá</th>
                    <th className="px-4 py-3 text-right">Hạn giao</th>
                    <th className="px-4 py-3 text-right">Khả dụng / Đang SX</th>
                    <th className="px-4 py-3">Điều chỉnh kho (delta)</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {mySkus.map((sku) => {
                    const isEditing = editingSkuId === sku.skuId;
                    const isPaused = sku.availableStock === 0;
                    const isRowBusy = busyRow?.skuId === sku.skuId;
                    const isImageBusy = isRowBusy && busyRow?.action === "image";
                    const customDelta = customDeltaBySku[sku.skuId] ?? "";
                    const hasCustomImage = Boolean(sku.imageUrl?.trim());
                    const displayImageUrl = hasCustomImage ? sku.imageUrl : sku.templateImageUrl;

                    return (
                      <tr
                        key={sku.skuId}
                        className={isPaused ? "bg-slate-50/60" : "hover:bg-slate-50/70"}
                      >
                        <td className="px-4 py-4 font-semibold text-slate-900">
                          <div>SKU-{sku.skuId}</div>
                          {isPaused && (
                            <span className="mt-1 inline-flex rounded-full bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold">
                              Tạm ngừng
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex items-start gap-3">
                            <ProductImage
                              imageUrl={displayImageUrl}
                              alt={sku.templateName ?? `Mẫu #${sku.templateId}`}
                              category={sku.category}
                              className="h-12 w-16 rounded-md border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-800">
                                  {sku.templateName ?? `Mẫu #${sku.templateId}`}
                                </span>
                                {hasCustomImage ? (
                                  <span className="rounded bg-blue-50 text-blue-700 border border-blue-200 px-1.5 py-0.5 text-[10px] font-semibold">
                                    Ảnh riêng
                                  </span>
                                ) : sku.templateImageUrl ? (
                                  <span className="rounded bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold">
                                    Ảnh mẫu sàn
                                  </span>
                                ) : (
                                  <span className="rounded bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 text-[10px] font-semibold">
                                    Chưa có ảnh
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {sku.category ?? "—"} • Template #{sku.templateId}
                              </div>

                              {/* Nút Thêm / Đổi / Xóa ảnh ngay trên từng SKU */}
                              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                <input
                                  ref={(el) => {
                                    rowFileInputRefs.current[sku.skuId] = el;
                                  }}
                                  type="file"
                                  accept="image/png,image/jpeg,image/webp"
                                  className="hidden"
                                  disabled={isRowBusy}
                                  onChange={(e) =>
                                    handleRowImageUpload(sku, e.target.files?.[0] ?? null)
                                  }
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={isRowBusy}
                                  onClick={() => rowFileInputRefs.current[sku.skuId]?.click()}
                                  className="h-7 px-2 text-xs text-blue-700 border-blue-200 hover:bg-blue-50 cursor-pointer"
                                >
                                  {isImageBusy ? (
                                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                                  ) : (
                                    <ImagePlus className="h-3 w-3 mr-1" />
                                  )}
                                  {hasCustomImage ? "Đổi ảnh" : "Thêm ảnh"}
                                </Button>

                                {hasCustomImage && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    disabled={isRowBusy}
                                    onClick={() => handleRowImageDelete(sku)}
                                    className="h-7 px-2 text-xs text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3 mr-1" />
                                    Xóa ảnh
                                  </Button>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-right">
                          {isEditing ? (
                            <Input
                              type="number"
                              min={1}
                              value={editBaseCost}
                              onChange={(e) => setEditBaseCost(e.target.value)}
                              className="w-32 ml-auto h-8 text-right"
                            />
                          ) : (
                            <span className="font-semibold text-blue-700">
                              {formatCurrency(sku.baseCost)}
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-right">
                          {isEditing ? (
                            <Input
                              type="number"
                              min={1}
                              step={1}
                              value={editLeadTime}
                              onChange={(e) => setEditLeadTime(e.target.value)}
                              className="w-20 ml-auto h-8 text-right"
                            />
                          ) : (
                            <span className="text-slate-700">{sku.leadTimeDays} ngày</span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-right">
                          <span className="font-bold text-emerald-700">{sku.availableStock}</span>
                          <span className="text-slate-400"> / </span>
                          <span className="font-semibold text-amber-600">
                            {sku.inProductionStock}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isRowBusy}
                              onClick={() => handleAdjustStock(sku, 50)}
                              className="h-7 px-2 text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50 cursor-pointer"
                            >
                              +50
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={isRowBusy || sku.availableStock < 10}
                              onClick={() => handleAdjustStock(sku, -10)}
                              className="h-7 px-2 text-xs text-red-600 border-red-200 hover:bg-red-50 cursor-pointer"
                            >
                              -10
                            </Button>
                            <Input
                              type="number"
                              step={1}
                              placeholder="±SL"
                              value={customDelta}
                              onChange={(e) =>
                                setCustomDeltaBySku((prev) => ({
                                  ...prev,
                                  [sku.skuId]: e.target.value,
                                }))
                              }
                              className="w-16 h-7 px-2 text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              disabled={isRowBusy || !customDelta.trim()}
                              onClick={() => handleAdjustStock(sku, customDelta)}
                              className="h-7 px-2 text-xs cursor-pointer"
                            >
                              {isRowBusy && busyRow?.action === "stock" ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                "Đặt"
                              )}
                            </Button>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-right">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                disabled={isRowBusy}
                                onClick={() => handleSaveTerms(sku)}
                                className="h-8 bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                              >
                                {isRowBusy && busyRow?.action === "terms" ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                ) : (
                                  <Save className="h-3.5 w-3.5 mr-1" />
                                )}
                                Lưu
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isRowBusy}
                                onClick={cancelEditing}
                                className="h-8 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isRowBusy}
                                onClick={() => startEditing(sku)}
                                className="h-8 cursor-pointer"
                              >
                                <Pencil className="h-3.5 w-3.5 mr-1" />
                                Sửa giá/hạn
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={isRowBusy || isPaused}
                                onClick={() => handlePauseSku(sku)}
                                className="h-8 text-amber-700 border-amber-200 hover:bg-amber-50 cursor-pointer"
                              >
                                {isRowBusy && busyRow?.action === "pause" ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                                ) : (
                                  <PauseCircle className="h-3.5 w-3.5 mr-1" />
                                )}
                                Tạm ngừng
                              </Button>
                            </div>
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