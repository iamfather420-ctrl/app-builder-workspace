import assert from "node:assert/strict";
import test from "node:test";
import { fetchMarketplaceProducts, marketplacePersistencePending, refreshMarketplaceProducts } from "./catalog.ts";

const artifactHash = "a".repeat(64);
const evidenceHash = "b".repeat(64);

test("catalog rejects non-authoritative and unavailable responses without local fallback", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    state: "AUTHORITATIVE_CATALOG_UNAVAILABLE",
    products: [],
  }), { status: 503, headers: { "content-type": "application/json" } });
  try {
    await assert.rejects(fetchMarketplaceProducts(), /HTTP 503/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("catalog rejects a response that attempts to grant execution authority", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    state: "AUTHORITATIVE_PUBLISHED_CATALOG",
    execution_authorized: true,
    products: [],
  }), { status: 200, headers: { "content-type": "application/json" } });
  try {
    await assert.rejects(fetchMarketplaceProducts(), /authority contract/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("catalog maps only separately published products and binds their proof digests", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({
    state: "AUTHORITATIVE_PUBLISHED_CATALOG",
    execution_authorized: false,
    products: [{
      id: "11111111-1111-4111-8111-111111111111",
      slug: "solvex-11111111",
      name: "Verified purpose-built solution",
      category: "Purpose-Built Business Software",
      shortDescription: "A verified solution.",
      description: "Purpose-built software for a customer problem.",
      priceCents: 25000,
      currency: "USD",
      artifactSha256: artifactHash,
      evidenceBundleSha256: evidenceHash,
      availability: "available",
      approvedForCommercialRelease: true,
      purpose: "Solve the submitted problem.",
      problemAddressed: "A documented customer problem.",
      capabilities: [],
      features: [],
      compatibility: [],
      publishedAt: "2026-12-20T00:00:00.000Z",
      solutionJobId: "22222222-2222-4222-8222-222222222222",
    }],
  }), { status: 200, headers: { "content-type": "application/json" } });
  try {
    const products = await fetchMarketplaceProducts();
    assert.equal(products.length, 1);
    assert.equal(products[0].evidence, "VERIFIED");
    assert.equal(products[0].priceCents, 25000);
    assert.equal(products[0].artifactSha256, artifactHash);
    assert.equal(products[0].evidenceBundleSha256, evidenceHash);
    assert.equal(products[0].reversible, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("catalog removes withdrawn products after expiry and hides products while persistence is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  const originalNow = Date.now;
  let now = originalNow();
  let calls = 0;
  const product = {
    id: "11111111-1111-4111-8111-111111111111",
    slug: "solvex-11111111",
    name: "Verified solution",
    category: "software",
    shortDescription: "Verified.",
    description: "Verified solution.",
    priceCents: 25000,
    currency: "USD",
    artifactSha256: artifactHash,
    evidenceBundleSha256: evidenceHash,
    availability: "available",
    approvedForCommercialRelease: true,
    purpose: "Solve a problem.",
    problemAddressed: "A documented problem.",
    capabilities: [],
    features: [],
    compatibility: [],
    publishedAt: "2026-12-20T00:00:00.000Z",
    solutionJobId: "22222222-2222-4222-8222-222222222222",
  };
  let payload: Record<string, unknown> = {
    state: "AUTHORITATIVE_PUBLISHED_CATALOG",
    execution_authorized: false,
    persistence: "READY",
    products: [product],
  };
  Date.now = () => now;
  globalThis.fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const concurrent = await Promise.all([refreshMarketplaceProducts(), fetchMarketplaceProducts()]);
    assert.equal(calls, 1);
    assert.equal(concurrent[0].length, 1);
    assert.equal(marketplacePersistencePending(), false);

    payload = { ...payload, products: [] };
    assert.equal((await fetchMarketplaceProducts()).length, 1);
    assert.equal(calls, 1);

    now += 30_001;
    assert.deepEqual(await fetchMarketplaceProducts(), []);
    assert.equal(calls, 2);

    payload = { ...payload, persistence: "MARKETPLACE_PERSISTENCE_MIGRATION_PENDING", products: [product] };
    assert.deepEqual(await refreshMarketplaceProducts(), []);
    assert.equal(marketplacePersistencePending(), true);

    payload = { ...payload, persistence: "READY" };
    assert.equal((await refreshMarketplaceProducts()).length, 1);
    assert.equal(marketplacePersistencePending(), false);
  } finally {
    globalThis.fetch = originalFetch;
    Date.now = originalNow;
  }
});
