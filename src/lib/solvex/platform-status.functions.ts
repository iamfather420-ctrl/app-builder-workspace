import { createServerFn } from "@tanstack/react-start";

export type ServiceState = "READY" | "PUBLIC_ONLY" | "UNAVAILABLE" | "FAIL_CLOSED";

export type PlatformService = {
  name: string;
  state: ServiceState;
  detail: string;
};

function present(name: string): boolean {
  return Boolean(process.env[name]?.trim());
}

async function spaceHealth(): Promise<{ ok: boolean; detail: string }> {
  try {
    const response = await fetch("https://uarefake.space/api/health", {
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const body = (await response.text()).slice(0, 180);
    return {
      ok: response.ok,
      detail: response.ok ? body : `HTTP ${response.status}`,
    };
  } catch {
    return { ok: false, detail: "uarefake.space health did not answer." };
  }
}

/** Live wiring report. Never returns secret values. */
export const readPlatformStatus = createServerFn({ method: "GET" }).handler(async () => {
  const paypalRest = [
    "PAYPAL_LIVE_CLIENT_SECRET",
    "PAYPAL_LIVE_SECRET",
    "PAYPAL_LIVE_LIVE_NT_SECRET",
    "PAYPAL_CLIENT_SECRET",
    "PAYPAL_SANDBOX_CLIENT_SECRET",
    "PAYPAL_SANDBOX_KEY",
  ].some(present);
  const database = present("DATABASE_URL") || present("NEON_DATABASE_URL");
  const xai = present("XAI_API_KEY");
  const space = await spaceHealth();

  const services: PlatformService[] = [
    {
      name: "xAI compiler",
      state: xai ? "READY" : "UNAVAILABLE",
      detail: xai
        ? "XAI_API_KEY is present. solve --grok and open Daisy questions use it. The key is never sent to the browser."
        : "XAI_API_KEY is absent. Remote compile stays closed.",
    },
    {
      name: "PayPal hosted checkout",
      state: "PUBLIC_ONLY",
      detail: "The headquarters hosted button is in the storefront. That is not REST capture authority.",
    },
    {
      name: "PayPal REST",
      state: paypalRest ? "READY" : "FAIL_CLOSED",
      detail: paypalRest
        ? "A PayPal secret is present. Capture still requires an order and a provider receipt."
        : "EXTERNAL_PROVIDER_REQUIRED. No PayPal client secret is in this runtime.",
    },
    {
      name: "Database",
      state: database ? "READY" : "FAIL_CLOSED",
      detail: database
        ? "A database URL is present."
        : "No DATABASE_URL or NEON_DATABASE_URL. Records are not pretended into Neon.",
    },
    {
      name: "uarefake.space",
      state: space.ok ? "READY" : "UNAVAILABLE",
      detail: space.detail,
    },
    {
      name: "Production execution",
      state: "FAIL_CLOSED",
      detail: "Production power stays withheld. Daisy can still run a dirty candidate in the terminal isolate and keep a receipt when the repeat and the independent check pass.",
    },
  ];

  return {
    sources: {
      app: "iamfather420-ctrl/app-builder-workspace",
      headquarters: "iamfather420-ctrl/web-build@9f28d3c",
      terminal: "iamfather420-ctrl/new_terminal@30725cd",
      website: "iamfather420-ctrl/.com",
      space: "iamfather420-ctrl/solvex-terminal-ui",
    },
    services,
  };
});
