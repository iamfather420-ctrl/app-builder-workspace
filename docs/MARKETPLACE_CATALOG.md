# Shared marketplace catalog

The APK reads the exact same public catalog endpoint as the `uarefake.com` marketplace:

`https://solvex-kinetic-120-clone.onrender.com/api/enterprise/marketplace/catalog`

An optional `VITE_SOLVEX_MARKETPLACE_CATALOG_URL` build variable can override the endpoint for a controlled environment. The default remains the canonical Kinetic API.

The client accepts only the `AUTHORITATIVE_PUBLISHED_CATALOG` response envelope, requires `execution_authorized=false`, and validates the published product price and artifact/evidence SHA-256 digests. The backend catalog includes only records that have a separately verified product-correctness state, a positive price, and a persisted OWNER/ADMIN publication approval.

If the endpoint is unavailable or its response fails validation, the APK displays no local fallback products. Catalog visibility never grants deployment or execution authority.
