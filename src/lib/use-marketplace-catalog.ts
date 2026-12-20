import { useEffect, useState } from "react";
import { fetchMarketplaceProducts, type Product } from "@/lib/catalog";
import { useAppStore } from "@/lib/store";

export function useMarketplaceCatalog() {
  const products = useAppStore((state) => state.catalogProducts);
  const setCatalogProducts = useAppStore((state) => state.setCatalogProducts);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    void fetchMarketplaceProducts()
      .then((loaded) => {
        if (cancelled) return;
        setCatalogProducts(loaded);
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setCatalogProducts([]);
        setStatus("unavailable");
      });
    return () => { cancelled = true; };
  }, [setCatalogProducts]);

  return { products: products as Product[], status };
}
