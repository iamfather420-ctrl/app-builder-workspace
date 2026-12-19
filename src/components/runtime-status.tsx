import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { readPlatformStatus, type PlatformService } from "@/lib/solvex/platform-status.functions";

const TONE: Record<PlatformService["state"], string> = {
  READY: "text-stamp",
  PUBLIC_ONLY: "text-fg",
  UNAVAILABLE: "text-muted",
  FAIL_CLOSED: "text-gate",
};

export function RuntimeStatus() {
  const load = useServerFn(readPlatformStatus);
  const [services, setServices] = useState<PlatformService[] | null>(null);
  const [sources, setSources] = useState<Record<string, string> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    load()
      .then((result) => {
        if (!live) return;
        setServices(result.services);
        setSources(result.sources);
      })
      .catch(() => {
        if (live) setError("Runtime status could not be read.");
      });
    return () => {
      live = false;
    };
  }, [load]);

  return (
    <section className="border-b border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-4">
        <p className="font-mono text-2xs uppercase tracking-mark text-muted">
          Linked runtime · app repo only · websites untouched
        </p>
        {error ? <p className="mt-2 text-sm text-gate">{error}</p> : null}
        {!services && !error ? (
          <p className="mt-2 font-mono text-xs text-muted">Reading linked services…</p>
        ) : null}
        {services ? (
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <li key={service.name} className="rounded-lg bg-bg px-3 py-2 hairline">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-medium">{service.name}</span>
                  <span className={`font-mono text-3xs uppercase tracking-mark ${TONE[service.state]}`}>
                    {service.state.replaceAll("_", " ")}
                  </span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{service.detail}</p>
              </li>
            ))}
          </ul>
        ) : null}
        {sources ? (
          <p className="mt-3 font-mono text-3xs leading-relaxed text-muted">
            {sources.app} · from {sources.headquarters} + {sources.terminal} · sites stay in {sources.website} and {sources.space}
          </p>
        ) : null}
      </div>
    </section>
  );
}
