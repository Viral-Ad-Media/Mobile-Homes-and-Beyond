import { requireUser } from "@/lib/auth";
import { blobEnabled } from "@/lib/admin/actions/media";
import ProductScreen from "../../../_components/ProductScreen";

export const metadata = { title: "Add New Product" };

export default async function NewProduct() {
  await requireUser("manage_products");
  return (
    <div className="wrap">
      <h1>Add New Product</h1>
      <ProductScreen blob={await blobEnabled()} />
    </div>
  );
}
