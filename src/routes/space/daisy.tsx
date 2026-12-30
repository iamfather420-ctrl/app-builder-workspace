import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { consultDaisy, DAISY_UNAVAILABLE } from "@/lib/daisy";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/space/daisy")({ component: DaisyPage });

type Msg = { role: "you" | "daisy"; text: string };

export function DaisyPage() {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([
    {
      role: "daisy",
      text: "Daisy unavailable. The authoritative daisy-session/v1 session is not live. This page does not simulate cognition or progress.",
    },
  ]);

  async function ask(prompt: string) {
    const q = prompt.trim();
    if (!q || busy) return;
    setBusy(true);
    setInput("");
    setMsgs((m) => [...m, { role: "you", text: q }]);
    try {
      const res = await consultDaisy({ data: { prompt: q } });
      setMsgs((m) => [...m, { role: "daisy", text: res.text || DAISY_UNAVAILABLE }]);
    } catch {
      setMsgs((m) => [
        ...m,
        { role: "daisy", text: "Daisy unavailable. Cognition transport failed." },
      ]);
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-extrabold tracking-tight">
          Daisy cognition
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Daisy unavailable until the authenticated Full-Build session is live.
          No external language model is called, and no stage progress is invented.
        </p>
      </div>
      <div className="mt-6 rounded-xl bg-surface p-4 hairline">
        <div className="flex max-h-96 flex-col gap-3 overflow-y-auto">
          {msgs.map((m, i) => (
            <div
              key={`${m.role}-${i}`}
              className={
                m.role === "you"
                  ? "ml-8 rounded-lg bg-elevated px-3 py-2 text-sm"
                  : "mr-8 rounded-lg bg-bg px-3 py-2 text-sm hairline"
              }
            >
              <p className="font-mono text-2xs uppercase tracking-kicker text-muted">
                {m.role === "you" ? "Operator" : "Daisy"}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">{m.text}</p>
            </div>
          ))}
        </div>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            void ask(input);
          }}
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask Daisy. Unavailable until the authoritative session is live."
            className="min-h-11 flex-1 rounded-md bg-bg px-3 text-sm outline-none hairline placeholder:text-subtle"
            maxLength={1200}
          />
          <Button type="submit" disabled={busy}>
            {busy ? "Checking…" : "Consult"}
          </Button>
        </form>
      </div>
    </div>
  );
}
