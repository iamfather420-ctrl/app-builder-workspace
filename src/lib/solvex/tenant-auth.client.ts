import type { MobileOidcConfig } from "./tenant-auth.functions";

export const TENANT_SESSION_KEY = "solvex.oidc.session-token";
export const OIDC_PENDING_STATE_KEY = "solvex.oidc.pending-state";
export const OIDC_PENDING_NONCE_KEY = "solvex.oidc.pending-nonce";
export const OIDC_PENDING_VERIFIER_KEY = "solvex.oidc.pending-verifier";

export function getTenantSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(TENANT_SESSION_KEY);
  } catch {
    return null;
  }
}

export function setTenantSessionToken(token: string): void {
  window.sessionStorage.setItem(TENANT_SESSION_KEY, token);
}

export function clearTenantSessionToken(): void {
  try {
    window.sessionStorage.removeItem(TENANT_SESSION_KEY);
  } catch {
    // Storage may be unavailable; server-side revocation remains authoritative.
  }
}

export function clearPendingOidcLogin(): void {
  try {
    window.sessionStorage.removeItem(OIDC_PENDING_STATE_KEY);
    window.sessionStorage.removeItem(OIDC_PENDING_NONCE_KEY);
    window.sessionStorage.removeItem(OIDC_PENDING_VERIFIER_KEY);
  } catch {
    // Nothing to clear.
  }
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function randomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  window.crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

/** Start the same public-client OIDC authorization-code + PKCE flow as SOLVEX. */
export async function beginTenantSignIn(config: MobileOidcConfig): Promise<void> {
  const codeVerifier = randomToken(32);
  const state = randomToken(32);
  const nonce = randomToken(32);
  const digest = await window.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(codeVerifier),
  );
  const codeChallenge = base64Url(new Uint8Array(digest));
  const redirectUri = new URL("/oidc-callback", window.location.origin).toString();

  window.sessionStorage.setItem(OIDC_PENDING_STATE_KEY, state);
  window.sessionStorage.setItem(OIDC_PENDING_NONCE_KEY, nonce);
  window.sessionStorage.setItem(OIDC_PENDING_VERIFIER_KEY, codeVerifier);

  const authorization = new URL(config.authorization_endpoint);
  authorization.searchParams.set("client_id", config.client_id);
  authorization.searchParams.set("redirect_uri", redirectUri);
  authorization.searchParams.set("response_type", "code");
  authorization.searchParams.set("scope", config.scope);
  authorization.searchParams.set("resource", config.resource);
  authorization.searchParams.set("code_challenge", codeChallenge);
  authorization.searchParams.set("code_challenge_method", "S256");
  authorization.searchParams.set("state", state);
  authorization.searchParams.set("nonce", nonce);

  window.location.assign(authorization.toString());
}
