"use client";
import type { ProductBlock } from "@/lib/admin/blocks";
import ProductDesigner from "./ProductDesigner";

export default function ProductScreen({ initial, blob }: { initial?: ProductBlock & { id?: number }; blob: boolean }) {
  return <ProductDesigner standalone initial={initial} blob={blob} canSave onClose={() => (window.location.href = "/admin/products/")} />;
}
