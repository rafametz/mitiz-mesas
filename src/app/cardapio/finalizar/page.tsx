import { getPublicMenu } from "@/application/menu/get-public-menu";
import { getStoreInfo } from "@/application/menu/get-store-settings";
import { CheckoutForm } from "./checkout-form";

export const dynamic = "force-dynamic";

export default async function FinalizarPage() {
  const [categories, store] = await Promise.all([getPublicMenu(), getStoreInfo()]);
  return <CheckoutForm categories={categories} store={store} />;
}
