import Image from "next/image";

export function BrandMark({ size, className }: { size: number; className?: string }) {
  return <Image unoptimized src="/icons/terralog.svg" alt="" width={size} height={size} className={className} loading="eager" />;
}
