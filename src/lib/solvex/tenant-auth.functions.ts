import { createClientOnlyFn, createMiddleware, createServerFn } from "@tanstack/react-start";
export type MobileOidcConfig = {
  issuer: string;
  client_id: string;
  authorization_endpoint: string;
  resource: string;
  scope: string;
};

const getTenantSessionTokenForMiddleware = createClientOnlyFn(() => {
  try {
    return window.sessionStorage.getItem("solvex.oidc.session-token");
  } catch {
    return null;
  }
});

function validateCodeExchange(input: unknown) {
  if (!input || typeof input !== "object") throw new Error("Invalid OIDC callback.");
  const data = input as Record<string, unknown>;
  for (const key of ["code", "code_verifier", "redirect_uri", "state", "nonce"] as const) {
    if (typeof data[key] !== "string" || !data[key].trim() || data[key].length > 4096) {
      throw new Error(`OIDC callback is missing ${key}.`);
    }
  }
  return {
    code: data.code as string,
    code_verifier: data.code_verifier as string,
    redirect_uri: data.redirect_uri as string,
    state: data.state as string,
    nonce: data.nonce as string,
  };
}

export const getMobileOidcConfig = createServerFn({ method: "GET" })
  .handler(async () => {
    const { SOLVEX_API_BASE_URL } = await import("./tenant-auth.server");
    const response = await fetch(`${SOLVEX_API_BASE_URL}/api/mobile-auth/config`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error("The shared SOLVEX OIDC sign-in service is unavailable.");
    const config = await response.json() as Partial<MobileOidcConfig>;
    if (!config.issuer || !config.client_id || !config.authorization_endpoint || !config.resource || !config.scope) {
      throw new Error("The shared SOLVEX OIDC configuration is incomplete.");
    }
    return config as MobileOidcConfig;
  });

export const completeMobileOidcLogin = createServerFn({ method: "POST" })
  .validator(validateCodeExchange)
  .handler(async ({ data }) => {
    const { SOLVEX_API_BASE_URL, verifySolvexTenantSession } = await import("./tenant-auth.server");
    const response = await fetch(`${SOLVEX_API_BASE_URL}/api/mobile-auth/token-exchange`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(data),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const exchange = await response.json().catch(() => ({})) as { token?: string; error?: string };
    if (!response.ok || typeof exchange.token !== "string") {
      throw new Error(exchange.error || "SOLVEX OIDC code exchange was rejected.");
    }
    const principal = await verifySolvexTenantSession(exchange.token);
    return { token: exchange.token, principal };
  });

export const tenantSessionMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    return next({
      sendContext: {
        solvexTenantSessionToken: getTenantSessionTokenForMiddleware() ?? undefined,
      },
    });
  })
  .server(async ({ next, context }) => {
    const token = context.solvexTenantSessionToken;
    if (typeof token !== "string" || !token) {
      throw new Error("A verified SOLVEX OIDC tenant sign-in is required.");
    }
    const { verifySolvexTenantSession } = await import("./tenant-auth.server");
    const principal = await verifySolvexTenantSession(token);
    return next({
      context: {
        solvexTenantSessionToken: token,
        solvexTenantPrincipal: principal,
      },
    });
  });

export const optionalTenantSessionMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    return next({
      sendContext: {
        solvexTenantSessionToken: getTenantSessionTokenForMiddleware() ?? undefined,
      },
    });
  })
  .server(async ({ next, context }) => {
    const token = typeof context.solvexTenantSessionToken === "string"
      ? context.solvexTenantSessionToken
      : undefined;
    if (!token) {
      return next({
        context: {
          solvexTenantSessionToken: undefined as string | undefined,
          solvexTenantPrincipal: undefined as import("./tenant-auth.server").VerifiedTenantPrincipal | undefined,
        },
      });
    }
    const { verifySolvexTenantSession } = await import("./tenant-auth.server");
    const principal = await verifySolvexTenantSession(token);
    return next({
      context: {
        solvexTenantSessionToken: token as string | undefined,
        solvexTenantPrincipal: principal as import("./tenant-auth.server").VerifiedTenantPrincipal | undefined,
      },
    });
  });

export const getTenantSessionStatus = createServerFn({ method: "GET" })
  .middleware([tenantSessionMiddleware])
  .handler(async ({ context }) => context.solvexTenantPrincipal);

export const revokeTenantSession = createServerFn({ method: "POST" })
  .middleware([tenantSessionMiddleware])
  .handler(async ({ context }) => {
    const { solvexApiRequest } = await import("./tenant-auth.server");
    await solvexApiRequest("/api/mobile-auth/logout", context.solvexTenantSessionToken, {
      method: "POST",
    });
    return { revoked: true };
  });
