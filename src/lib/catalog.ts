export type EvidenceState =
  | "VERIFIED"
  | "PARTIAL"
  | "INTENDED"
  | "CLAIM"
  | "UNKNOWN";

export type Product = {
  sku: string;
  title: string;
  short: string;
  blurb: string;
  priceCents: number;
  cadence: "once" | "seat";
  category: "intelligence" | "identity" | "execution" | "proof" | "commerce";
  evidence: EvidenceState;
  proofBundle: string;
  solutionId: string;
  artifactSha256: string;
  evidenceBundleSha256: string;
  reversible: boolean;
  sla: string;
  specs: { label: string; value: string }[];
};

type PublishedCatalogProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  shortDescription: string;
  description: string;
  priceCents: number;
  currency: string;
  artifactSha256: string;
  evidenceBundleSha256: string;
  availability: string;
  approvedForCommercialRelease: boolean;
  purpose: string;
  problemAddressed: string;
  capabilities: string[];
  features: string[];
  compatibility: string[];
  publishedAt: string;
  solutionJobId: string;
};

let catalogRequest: Promise<Product[]> | null = null;
let catalogInFlight = false;
let catalogLoadedAt = 0;
let persistencePending = false;
const CATALOG_CACHE_MS = 30_000;

export function marketplacePersistencePending(): boolean {
  return persistencePending;
}

function isPublishedCatalogProduct(value: unknown): value is PublishedCatalogProduct {
  if (!value || typeof value !== "object") return false;
  const product = value as Partial<PublishedCatalogProduct>;
  return typeof product.id === "string" &&
    typeof product.slug === "string" &&
    typeof product.name === "string" &&
    typeof product.category === "string" &&
    typeof product.shortDescription === "string" &&
    typeof product.description === "string" &&
    Number.isSafeInteger(product.priceCents) &&
    Number(product.priceCents) > 0 &&
    product.currency === "USD" &&
    typeof product.artifactSha256 === "string" &&
    /^[a-f0-9]{64}$/.test(product.artifactSha256) &&
    typeof product.evidenceBundleSha256 === "string" &&
    /^[a-f0-9]{64}$/.test(product.evidenceBundleSha256) &&
    product.availability === "available" &&
    product.approvedForCommercialRelease === true &&
    typeof product.purpose === "string" &&
    typeof product.problemAddressed === "string" &&
    Array.isArray(product.capabilities) &&
    Array.isArray(product.features) &&
    Array.isArray(product.compatibility) &&
    typeof product.publishedAt === "string" &&
    typeof product.solutionJobId === "string";
}

function toProduct(value: PublishedCatalogProduct): Product {
  const category = /jit/i.test(value.category)
    ? "execution"
    : /product/i.test(value.category)
      ? "proof"
      : "commerce";
  return {
    sku: value.slug,
    title: value.name,
    short: value.shortDescription,
    blurb: value.description,
    priceCents: value.priceCents,
    cadence: "once",
    category,
    evidence: "VERIFIED",
    proofBundle: value.evidenceBundleSha256,
    solutionId: value.solutionJobId,
    artifactSha256: value.artifactSha256,
    evidenceBundleSha256: value.evidenceBundleSha256,
    reversible: false,
    sla: "Not specified",
    specs: [
      { label: "Category", value: value.category },
      { label: "Solution job", value: value.solutionJobId },
      { label: "Artifact SHA-256", value: value.artifactSha256 },
      { label: "Evidence SHA-256", value: value.evidenceBundleSha256 },
    ],
  };
}

/** Read the same published catalog proxy used by uarefake.com. */
export async function fetchMarketplaceProducts(): Promise<Product[]> {
  if (catalogRequest && (catalogInFlight ||
      (Date.now() >= catalogLoadedAt && Date.now() - catalogLoadedAt < CATALOG_CACHE_MS))) {
    return catalogRequest;
  }
  return startCatalogRequest();
}

export async function refreshMarketplaceProducts(): Promise<Product[]> {
  if (catalogRequest && catalogInFlight) return catalogRequest;
  return startCatalogRequest();
}

function startCatalogRequest(): Promise<Product[]> {
  catalogInFlight = true;
  catalogRequest = (async () => {
    const endpoint = import.meta.env?.VITE_SOLVEX_MARKETPLACE_CATALOG_URL?.trim()
      || "https://solvex-kinetic-120-clone.onrender.com/api/enterprise/marketplace/catalog";
    const response = await fetch(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Marketplace catalog returned HTTP ${response.status}.`);
    const payload = await response.json() as {
      state?: unknown;
      products?: unknown;
      execution_authorized?: unknown;
      persistence?: unknown;
    };
    if (payload.state !== "AUTHORITATIVE_PUBLISHED_CATALOG" ||
        payload.execution_authorized !== false ||
        !Array.isArray(payload.products)) {
      throw new Error("Marketplace catalog response failed its authority contract.");
    }
    persistencePending = payload.persistence !== undefined && payload.persistence !== "READY";
    catalogLoadedAt = Date.now();
    catalogInFlight = false;
    return persistencePending ? [] : payload.products.filter(isPublishedCatalogProduct).map(toProduct);
  })().catch((error) => {
    catalogRequest = null;
    catalogInFlight = false;
    persistencePending = false;
    throw error;
  });
  return catalogRequest;
}

export const products: Product[] = [];

export function productBySku(sku: string) {
  return products.find((product) => product.sku === sku);
}

export const categories = [
  { id: "all", label: "All" },
  { id: "intelligence", label: "Intelligence" },
  { id: "identity", label: "Identity" },
  { id: "execution", label: "Execution" },
  { id: "proof", label: "Proof" },
  { id: "commerce", label: "Commerce" },
] as const;
