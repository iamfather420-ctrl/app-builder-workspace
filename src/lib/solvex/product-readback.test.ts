import test from "node:test";
import assert from "node:assert/strict";
import { projectProductReadback, TERMINAL_SESSION_CAVEAT } from "./product-readback.ts";

const PRODUCT = "prod-11111111-2222-4333-8444-555555555555";
const SHA = "a".repeat(64);

test("generated product links only to the authenticated terminal page", () => {
  const view = projectProductReadback({
    job: {
      productId: PRODUCT,
      productUrl: `/products/${PRODUCT}`,
      productStatus: "PASSED",
      productAvailability: "GENERATED",
      artifactSha256: SHA.toUpperCase(),
      releaseAuthorization: "NOT_AUTHORIZED",
    },
  });
  assert.equal(view.productId, PRODUCT);
  assert.equal(view.openable, true);
  assert.equal(view.productUrl, `https://uarefake.space/products/${PRODUCT}`);
  assert.equal(view.artifactSha256, SHA);
  assert.equal(view.releaseAuthorization, "NOT_AUTHORIZED");
  assert.equal(view.blockedLabel, null);
  assert.match(TERMINAL_SESSION_CAVEAT, /not a terminal session/);
});

test("BLOCKED record with productId/productUrl gets no link", () => {
  for (const state of ["BLOCKED", "UNAVAILABLE", "FAILED", "WITHDRAWN", "NOT_GENERATED"]) {
    for (const payload of [
      { productId: PRODUCT, productUrl: `/products/${PRODUCT}`, productStatus: state },
      { productId: PRODUCT, productStatus: "PASSED", productAvailability: state },
      { productId: PRODUCT, productStatus: state, productAvailability: "GENERATED" },
    ]) {
      const view = projectProductReadback(payload);
      assert.equal(view.productId, PRODUCT);
      assert.equal(view.openable, false);
      assert.equal(view.productUrl, null);
      assert.ok(view.blockedLabel);
    }
  }
  const blocked = projectProductReadback({
    productId: "prod-blocked-0123456789abcdef0123",
    productUrl: "/products/prod-blocked-0123456789abcdef0123",
    productStatus: "BLOCKED",
    productAvailability: "BLOCKED",
  });
  assert.equal(blocked.openable, false);
  assert.equal(blocked.productUrl, null);
  assert.match(blocked.blockedLabel ?? "", /Product blocked/);
  // Blocked-record id alone is never openable.
  assert.equal(
    projectProductReadback({ productId: "prod-blocked-0123456789abcdef0123" }).openable,
    false,
  );
});

test("absent/malformed fields stay absent; supplied URLs are never honoured", () => {
  for (const payload of [{}, { productId: null }, null, undefined, { productId: "../../etc" }]) {
    const view = projectProductReadback(payload);
    assert.equal(view.productId, null);
    assert.equal(view.productUrl, null);
    assert.equal(view.openable, false);
    assert.equal(view.blockedLabel, null);
  }
  const evil = projectProductReadback({
    productId: PRODUCT,
    productUrl: "https://evil.example/products/" + PRODUCT,
    productStatus: "GENERATED",
    artifactSha256: "nope",
  });
  assert.equal(evil.productUrl, `https://uarefake.space/products/${PRODUCT}`);
  assert.equal(evil.artifactSha256, null);
});
