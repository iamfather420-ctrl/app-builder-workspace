import { useCallback, useEffect, useState } from "react";
import { fetchMarketplaceProducts, marketplacePersistencePending, refreshMarketplaceProducts, type Product } from "@/lib/catalog";
import { useAppStore } from "@/lib/store";

export function useMarketplaceCatalog() {
  const products = useAppStore((state) => state.catalogProducts);
  const setCatalogProducts = useAppStore((state) => state.setCatalogProducts);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [pending, setPending] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");
    const request = attempt === 0 ? fetchMarketplaceProducts() : refreshMarketplaceProducts();
    void request
      .then((loaded) => {
        if (cancelled) return;
        setCatalogProducts(loaded);
        setPending(marketplacePersistencePending());
        setStatus("ready");
      })
      .catch(() => {
        if (cancelled) return;
        setCatalogProducts([]);
        setPending(false);
        setStatus("unavailable");
      });
    return () => { cancelled = true; };
  }, [setCatalogProducts, attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  return { products: products as Product[], status, pending, refresh };
}
