import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageShell } from "@/components/nav";
import { StateChip } from "@/components/ui/badge";
import { categories, type Product } from "@/lib/catalog";
import { useMarketplaceCatalog } from "@/lib/use-marketplace-catalog";
import { formatUsd } from "@/lib/utils";

export const Route = createFileRoute("/store")({ component: Store });

function Store() {
  const [cat, setCat] = useState<(typeof categories)[number]["id"]>("all");
  const { products, status, pending, refresh } = useMarketplaceCatalog();
  const list = cat === "all" ? products : products.filter((p) => p.category === cat);

  return (
    <PageShell>
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p className="font-mono text-2xs uppercase tracking-mark text-muted">
          uarefake.com · verified marketplace
        </p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight md:text-5xl">
          Solutions that survived the gate.
        </h1>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
          Unverified products cannot enter the verified marketplace state.
          Entitlement is not execution authority. Checkout is PayPal DN-35
          hosted buttons — capture happens at PayPal, not as a simulated
          receipt.
        </p>
        {status === "loading" ? <p className="mt-6 text-sm text-muted">Loading the authoritative published catalog…</p> : null}
        {pending ? <p role="status" className="mt-6 text-sm text-muted">Persistent marketplace storage is not ready. No products are being offered.</p> : null}
        {status === "unavailable" ? <p role="alert" className="mt-6 text-sm text-stamp">The authoritative catalog is unavailable. No local or unverified products are shown.</p> : null}
        <button type="button" onClick={refresh} disabled={status === "loading"} className="mt-4 rounded-md px-3 py-2 text-xs hairline">
          Refresh catalog
        </button>
        <div className="mt-8 flex flex-wrap gap-2">
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={
                cat === c.id
                  ? "rounded-md bg-fg px-3 py-2 text-xs uppercase tracking-kicker text-bg"
                  : "rounded-md px-3 py-2 text-xs uppercase tracking-kicker text-muted hairline"
              }
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <ProductCard key={p.sku} product={p} />
          ))}
        </div>
        {status === "ready" && !pending && list.length === 0 ? <p className="mt-8 rounded-xl bg-surface p-6 text-sm text-muted hairline">No products have been separately verified and approved for publication.</p> : null}
      </div>
    </PageShell>
  );
}

function ProductCard({ product }: { product: Product }) {
  return (
    <Link
      to="/store/$sku"
      params={{ sku: product.sku }}
      className="flex flex-col rounded-xl bg-surface p-5 hairline hairline-hover transition-[box-shadow] duration-150"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
          {product.solutionId}
        </p>
        <StateChip state={product.evidence} />
      </div>
      <h2 className="mt-3 font-display text-xl font-semibold tracking-tight">
        {product.title}
      </h2>
      <p className="mt-2 flex-1 text-sm text-muted">{product.short}</p>
      <p className="mt-4 font-mono text-sm tabular-nums">
        {product.evidence === "INTENDED"
          ? "Not for sale"
          : `${formatUsd(product.priceCents)}${product.cadence === "seat" ? " / seat" : ""}`}
      </p>
    </Link>
  );
}
