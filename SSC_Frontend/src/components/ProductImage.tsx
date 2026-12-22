import { useEffect, useState } from "react";
import { Laptop, Server, Network, Monitor, HardDrive, Cpu, Package } from "lucide-react";
import { resolveProductImageUrl } from "../services/api";

type ProductImageProps = {
  imageUrl?: string | null;
  alt: string;
  category?: string | null;
  className?: string;
};

function CategoryIcon({ category }: { category?: string | null }) {
  const c = (category ?? "").toLowerCase();
  const iconClass = "h-10 w-10 text-slate-400";
  if (c.includes("workstation") || c.includes("laptop")) return <Laptop className={iconClass} />;
  if (c.includes("máy chủ") || c.includes("edge")) return <Server className={iconClass} />;
  if (c.includes("mạng") || c.includes("switch")) return <Network className={iconClass} />;
  if (c.includes("màn hình")) return <Monitor className={iconClass} />;
  if (c.includes("lưu trữ") || c.includes("linh kiện")) return <HardDrive className={iconClass} />;
  if (c.includes("iot") || c.includes("điều khiển")) return <Cpu className={iconClass} />;
  return <Package className={iconClass} />;
}

export default function ProductImage({
  imageUrl,
  alt,
  category,
  className = "aspect-[4/3] w-full",
}: ProductImageProps) {
  const [failed, setFailed] = useState(false);
  const src = resolveProductImageUrl(imageUrl);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className={`${className} flex items-center justify-center bg-slate-100 text-slate-400`}>
        <CategoryIcon category={category} />
      </div>
    );
  }

  return (
    <div className={`${className} overflow-hidden bg-slate-100`}>
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover"
      />
    </div>
  );
}