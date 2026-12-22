import { createFileRoute } from "@tanstack/react-router";
import { createClientOnlyFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { completeMobileOidcLogin } from "@/lib/solvex/tenant-auth.functions";
const loadOidcClient = createClientOnlyFn(async () => import("@/lib/solvex/tenant-auth.client"));

export const Route = createFileRoute("/oidc-callback")({
  component: OidcCallback,
});

function OidcCallback() {
  const [message, setMessage] = useState("Verifying your SOLVEX tenant sign-in…");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;

    async function finish() {
      try {
        const oidcClient = await loadOidcClient();
        const params = new URLSearchParams(window.location.search);
        const code = params.get("code") ?? "";
        const returnedState = params.get("state") ?? "";
        const expectedState = window.sessionStorage.getItem(oidcClient.OIDC_PENDING_STATE_KEY) ?? "";
        const nonce = window.sessionStorage.getItem(oidcClient.OIDC_PENDING_NONCE_KEY) ?? "";
        const codeVerifier = window.sessionStorage.getItem(oidcClient.OIDC_PENDING_VERIFIER_KEY) ?? "";
        const redirectUri = new URL("/oidc-callback", window.location.origin).toString();

        // Remove the authorization code from the visible URL before continuing.
        window.history.replaceState({}, "", "/oidc-callback");

        if (params.has("error")) {
          throw new Error(params.get("error_description") || params.get("error") || "OIDC sign-in was cancelled.");
        }
        if (!code || !returnedState || returnedState !== expectedState || !nonce || !codeVerifier) {
          throw new Error("OIDC state verification failed. Restart SOLVEX sign-in.");
        }

        const result = await completeMobileOidcLogin({
          data: {
            code,
            code_verifier: codeVerifier,
            redirect_uri: redirectUri,
            state: returnedState,
            nonce,
          },
        });

        window.sessionStorage.setItem(oidcClient.TENANT_SESSION_KEY, result.token);
        oidcClient.clearPendingOidcLogin();
        if (active) {
          setMessage("Tenant membership verified. Opening the SOLVEX terminal…");
          window.location.replace("/intake");
        }
      } catch (error) {
        try {
          const oidcClient = await loadOidcClient();
          oidcClient.clearPendingOidcLogin();
        } catch {
          // Preserve the sign-in error if browser storage is unavailable.
        }
        if (active) {
          setFailed(true);
          setMessage(error instanceof Error ? error.message : "SOLVEX sign-in could not be completed.");
        }
      }
    }

    void finish();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-dvh bg-void px-4 py-16 text-fg">
      <div className="mx-auto max-w-xl rounded-xl border border-line bg-surface p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">SOLVEX · Secure sign-in</p>
        <h1 className="mt-3 text-2xl font-bold">Tenant authentication</h1>
        <p className={`mt-4 text-sm leading-6 ${failed ? "text-gate" : "text-muted"}`} role="status">
          {message}
        </p>
        {failed ? (
          <a className="mt-5 inline-block rounded-md bg-signal px-4 py-3 font-semibold text-ink" href="/intake">
            Return to intake and try again
          </a>
        ) : null}
      </div>
    </main>
  );
}
