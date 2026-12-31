import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { DaisyHologramGuide, type GuideView } from "@/components/DaisyHologramGuide";
import {
  WORKFLOW_TOUR,
  guideCommand,
  matchGuideTarget,
  readGuidePage,
  type GuideTarget,
} from "@/lib/daisyGuide";
import { resolveCanonicalUtterance } from "@/lib/daisyVoice";
import { welcome, css } from "apk-daisy-assets";

type Controller = {
  open: () => void;
  panel: () => void;
};
type ApkWindow = Window & { __solvexApkDaisy?: Controller };
const apkWindow = window as ApkWindow;

function isTerminal() {
  return (
    window.top === window &&
    location.protocol === "https:" &&
    (!location.port || location.port === "443") &&
    (location.hostname === "uarefake.space" || location.hostname === "www.uarefake.space")
  );
}

function authenticated() {
  return Boolean(document.querySelector(".uarefake-header .uarefake-session.is-verified"));
}

function readTargets(): GuideTarget[] {
  const targets = readGuidePage(authenticated());
  // Other official terminal routes, such as verification, have their own headings.
  const headings = document.querySelectorAll<HTMLElement>("main h1, main h2, main h3, main h4");
  headings.forEach((heading) => {
    if (heading.closest("#daisy-assistant, [data-daisy-overlay], [hidden], [inert]")) return;
    if (heading.closest(".uarefake-main")) return;
    if (!heading.getClientRects().length) return;
    const title = (heading.textContent ?? "").replace(/\s+/g, " ").trim();
    if (title.length < 3 || title.length > 100) return;
    if (targets.some((t) => t.title.toLowerCase() === title.toLowerCase())) return;
    const element = heading.parentElement ?? heading;
    const description = (heading.parentElement?.querySelector("p")?.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim();
    targets.push({
      id: "route-" + title.toLowerCase(),
      title,
      element,
      aliases: [title],
      explanation: description
        ? title + ". " + description.slice(0, 360)
        : "Here is " + title + ". Review the information and controls in this section.",
    });
  });
  return targets;
}

function messageParts(node: Element): { role: string; text: string } | null {
  const label = node.firstElementChild;
  if (!label || label.tagName !== "STRONG") return null;
  const role = (label.textContent ?? "").trim();
  const full = node.textContent ?? "";
  return { role, text: full.slice((label.textContent ?? "").length).trim() };
}

function ApkDaisy() {
  const [view, setView] = useState<GuideView>({ target: null, caption: "", sequence: 0 });
  const [hidden, setHidden] = useState(false);
  const [panel, setPanel] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [notice, setNotice] = useState("Ask me about any section, or start a guided tour.");
  const [voice, setVoice] = useState("");
  const [tour, setTour] = useState<number | null>(null);
  const [steps, setSteps] = useState<string[]>([]);
  const [options, setOptions] = useState<GuideTarget[]>([]);
  const current = useRef<GuideView>(view);
  const tourRef = useRef<number | null>(null);
  const stepsRef = useRef<string[]>([]);
  const sequence = useRef(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const revoke = useRef<(() => void) | null>(null);
  const speech = useRef(0);
  const pendingAI = useRef<{ sequence: number; guided: boolean } | null>(null);

  function stopAudio() {
    speech.current += 1;
    audio.current?.pause();
    audio.current = null;
    revoke.current?.();
    revoke.current = null;
  }

  async function speak(text: string) {
    stopAudio();
    if (!text) return;
    if (!authenticated()) {
      setVoice("Voice unavailable. Sign in to use Daisy's canonical Supertonic 3 F4 voice.");
      return;
    }
    const id = speech.current;
    setVoice("Checking canonical Daisy voice…");
    const result = await resolveCanonicalUtterance(text);
    if (id !== speech.current || !authenticated()) {
      if (result.kind === "canonical-audio") result.revoke();
      return;
    }
    if (result.kind !== "canonical-audio") {
      setVoice("Voice unavailable. No fallback voice is used.");
      return;
    }
    const player = new Audio(result.audioUrl);
    audio.current = player;
    revoke.current = result.revoke;
    player.addEventListener("ended", () => {
      if (id === speech.current) stopAudio();
    });
    player.addEventListener("error", () => {
      if (id === speech.current) {
        stopAudio();
        setVoice("Voice unavailable. No fallback voice is used.");
      }
    });
    try {
      await player.play();
      if (id === speech.current) setVoice("Canonical Supertonic 3 F4");
    } catch {
      if (id === speech.current) {
        stopAudio();
        setVoice("Voice unavailable. No fallback voice is used.");
      }
    }
  }

  function update(target: GuideTarget | null, caption: string) {
    sequence.current += 1;
    const next = { target, caption, sequence: sequence.current };
    current.current = next;
    setView(next);
    if (caption) setNotice(caption);
    if (target || caption) setHidden(false);
  }

  function setTourIndex(index: number | null) {
    tourRef.current = index;
    setTour(index);
  }

  function clear() {
    stopAudio();
    pendingAI.current = null;
    setTourIndex(null);
    sequence.current += 1;
    current.current = { target: null, caption: "", sequence: sequence.current };
    setView(current.current);
  }

  function visit(index: number, targets: GuideTarget[]): boolean {
    const target = targets.find((t) => t.id === stepsRef.current[index]);
    if (!target) return false;
    setTourIndex(index);
    const last = index === stepsRef.current.length - 1;
    update(
      target,
      `Step ${index + 1} of ${stepsRef.current.length}: ${target.explanation} ` +
        (last ? "This is the last step of the guide." : "Choose Next step when you are ready."),
    );
    return true;
  }

  // Returns true when the current page contains a destination for this request.
  function guide(input: string): boolean {
    const text = input.trim();
    if (!text) return false;
    stopAudio();
    pendingAI.current = null;
    const targets = readTargets();
    const command = guideCommand(text, tourRef.current !== null);
    const matched = matchGuideTarget(text, targets);
    if (command === "hide") {
      setHidden(true);
      setPanel(false);
      return true;
    }
    if (command === "show") {
      setHidden(false);
      return true;
    }
    if (command === "stop") {
      clear();
      setNotice("The guided walkthrough has ended. Ask me whenever you need help.");
      return true;
    }
    if (command === "repeat" && current.current.target) {
      const previous = current.current;
      const target = targets.find((t) => t.id === previous.target?.id);
      if (target) {
        update(target, previous.caption);
        return true;
      }
    }
    if (command === "next" || command === "previous") {
      if (tourRef.current !== null) {
        const next = tourRef.current + (command === "next" ? 1 : -1);
        if (next < 0) {
          setNotice("This is the first step of the guide.");
          return true;
        }
        if (next >= stepsRef.current.length) {
          setNotice("This is the last step of the guide.");
          return true;
        }
        if (visit(next, targets)) return true;
        setNotice("That step is no longer available on this page.");
        return false;
      }
      if (command === "next") {
        const available = WORKFLOW_TOUR.filter((id) => targets.some((t) => t.id === id));
        const index = available.findIndex((id) => id === current.current.target?.id);
        stepsRef.current = [...available];
        setSteps([...available]);
        if (available.length && visit(Math.min(index + 1, available.length - 1), targets))
          return true;
      }
    }
    const generic =
      matched &&
      ["intake", "overview", "progress"].includes(matched.id) &&
      !/\b(intake|progress|overview|problem|submit|constraints|documents)\b/i.test(text);
    if (command === "tour" && (!matched || generic)) {
      const available: string[] = WORKFLOW_TOUR.filter(
        (id) => targets.some((t) => t.id === id) && !(authenticated() && id === "signin"),
      );
      if (!available.length) available.push(...targets.slice(0, 6).map((t) => t.id));
      stepsRef.current = available;
      setSteps(available);
      if (available.length && visit(0, targets)) return true;
    }
    if (matched) {
      setTourIndex(null);
      update(matched, matched.explanation);
      return true;
    }
    setNotice(
      authenticated()
        ? "I couldn't match that to a section on this page. Choose a section below or ask Daisy AI in the existing Daisy chat."
        : "I couldn't match that to a section on this page. Choose a section below. Sign in to use Daisy's AI conversation and voice.",
    );
    return false;
  }

  function openChat() {
    const assistant = document.getElementById("daisy-assistant");
    if (assistant) {
      let parent: HTMLElement | null = assistant;
      while (parent) {
        if (parent instanceof HTMLDetailsElement) parent.open = true;
        parent = parent.parentElement;
      }
      assistant.scrollIntoView({ behavior: "auto", block: "start" });
      setHidden(false);
      setPanel(false);
      const target = readTargets().find((t) => t.id === "daisy");
      if (target) update(target, target.explanation);
    } else {
      location.assign("https://uarefake.space/#daisy-assistant");
    }
  }

  function showPanel() {
    setOptions(readTargets());
    setHidden(false);
    setPanel(true);
  }

  const latest = useRef({ guide, openChat, showPanel, clear });
  latest.current = { guide, openChat, showPanel, clear };

  useEffect(() => {
    apkWindow.__solvexApkDaisy = {
      open: () => latest.current.openChat(),
      panel: () => latest.current.showPanel(),
    };

    let deferred: number | undefined;

    let lastAuth = authenticated();
    let handledHash = "";
    const followHash = (force = false) => {
      const hash = location.hash;
      if (hash !== "#daisy-assistant") {
        handledHash = "";
        return;
      }
      if ((force || handledHash !== hash) && document.getElementById("daisy-assistant")) {
        handledHash = hash;
        window.clearTimeout(deferred);
        deferred = window.setTimeout(() => latest.current.openChat(), 100);
      }
    };
    const onHash = () => followHash(true);
    window.addEventListener("hashchange", onHash);

    const observer = new MutationObserver((records) => {
      followHash();
      const auth = authenticated();
      if (auth !== lastAuth) {
        lastAuth = auth;
        latest.current.clear();
        setVoice("");
      }
      for (const record of records) {
        for (const node of Array.from(record.addedNodes)) {
          if (!(node instanceof Element)) continue;
          const log = node.parentElement;
          if (!log?.matches('#daisy-assistant [aria-live="polite"]')) continue;
          const message = messageParts(node);
          if (!message) continue;
          // Covers typed messages and microphone input in the existing Daisy assistant.
          if (message.role === "YOU") {
            const handled = latest.current.guide(message.text);
            if (auth) pendingAI.current = { sequence: sequence.current, guided: handled };
          } else if (message.role === "DAISY") {
            const pending = pendingAI.current;
            const text =
              message.text.length > 700 ? message.text.slice(0, 697) + "…" : message.text;
            setNotice(text);
            if (pending && pending.sequence === sequence.current) {
              if (!pending.guided) {
                const target = matchGuideTarget(message.text, readTargets());
                update(target, text);
              }
              pendingAI.current = null;
            }
          }
        }
      }
      if (current.current.target && !current.current.target.element.isConnected) {
        const replacement = readTargets().find((t) => t.id === current.current.target?.id);
        if (replacement) {
          current.current = { ...current.current, target: replacement };
          setView(current.current);
        } else {
          current.current = { target: null, caption: "", sequence: sequence.current };
          setView(current.current);
        }
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class"],
    });
    followHash();

    return () => {
      window.clearTimeout(deferred);
      observer.disconnect();
      window.removeEventListener("hashchange", onHash);
      stopAudio();
    };
    // The injected controller lives for the lifetime of this document.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function run(text: string) {
    if (guide(text)) setPanel(false);
  }

  return (
    <>
      <DaisyHologramGuide
        welcome={welcome}
        view={view}
        listening={panel}
        hidden={hidden}
        onToggleHidden={() => {
          setHidden((value) => !value);
          setPanel(false);
          stopAudio();
        }}
      />
      <div className="apk-daisy-dock" data-daisy-overlay="true">
        <button
          type="button"
          aria-expanded={panel}
          onClick={() => (panel ? setPanel(false) : showPanel())}
        >
          Ask Daisy
        </button>
      </div>
      {panel && (
        <section
          className="apk-daisy-panel"
          data-daisy-overlay="true"
          aria-label="Daisy hologram guide"
        >
          <div className="apk-daisy-heading">
            <strong>DAISY HAMINJA</strong>
            <button type="button" onClick={() => setPanel(false)}>
              Close
            </button>
          </div>
          <p aria-live="polite">{notice}</p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const text = prompt.trim();
              if (!text) return;
              if (guide(text)) {
                setPrompt("");
                setPanel(false);
              }
            }}
          >
            <input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              maxLength={1000}
              aria-label="Ask Daisy where to go"
              placeholder="Where are my receipts?"
            />
            <button type="submit" disabled={!prompt.trim()}>
              Show me
            </button>
          </form>
          <div className="apk-daisy-actions">
            {tour === null ? (
              <button type="button" onClick={() => run("Walk me through each step")}>
                Walk me through the steps
              </button>
            ) : (
              <>
                <span>
                  Step {tour + 1} of {steps.length}
                </span>
                <button type="button" disabled={tour === 0} onClick={() => run("previous step")}>
                  Previous
                </button>
                {tour < steps.length - 1 && (
                  <button type="button" onClick={() => run("next step")}>
                    Next step
                  </button>
                )}
                <button type="button" onClick={() => run("stop guiding")}>
                  End guide
                </button>
              </>
            )}
          </div>
          <select
            aria-label="Choose a terminal section for Daisy to show"
            value=""
            onFocus={() => setOptions(readTargets())}
            onChange={(event) => {
              const target = readTargets().find((t) => t.id === event.target.value);
              if (target) {
                stopAudio();
                pendingAI.current = null;
                setTourIndex(null);
                update(target, target.explanation);
                setPanel(false);
              }
            }}
          >
            <option value="">Choose a section…</option>
            {options.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
          <div className="apk-daisy-actions">
            <button type="button" onClick={openChat}>
              Daisy AI chat
            </button>
            <button type="button" onClick={() => void speak(current.current.caption || notice)}>
              Hear Daisy
            </button>
          </div>
          {voice && <p role="status">{voice}</p>}
        </section>
      )}
      {!panel && tour !== null && !hidden && (
        <div className="apk-daisy-tour" data-daisy-overlay="true">
          <button
            type="button"
            disabled={tour === 0}
            onClick={() => run("previous step")}
            aria-label="Previous guide step"
          >
            ‹
          </button>
          <button type="button" onClick={showPanel}>
            Step {tour + 1}/{steps.length}
          </button>
          {tour < steps.length - 1 && (
            <button type="button" onClick={() => run("next step")}>
              Next
            </button>
          )}
          <button type="button" onClick={() => run("stop guiding")} aria-label="End Daisy guide">
            End
          </button>
        </div>
      )}
    </>
  );
}

function install() {
  if (!isTerminal() || apkWindow.__solvexApkDaisy) return;
  // Defer to the terminal's own guide once that presentation is deployed.
  let root: Root | null = null;
  let host: HTMLDivElement | null = null;
  let waiting: MutationObserver | null = null;
  let started = false;

  apkWindow.__solvexApkDaisy = {
    open: () => {
      requested = "open";
      start();
    },
    panel: () => {
      requested = "panel";
      start();
    },
  };
  let requested: "open" | "panel" | null = null;

  function ready() {
    const page = document.getElementById("root");
    return Boolean(document.body && page && page.childElementCount);
  }

  function start() {
    if (started || !isTerminal() || !ready()) return;
    started = true;
    waiting?.disconnect();

    // Allow the terminal's lazy-loaded workspace to mount an existing guide first.
    const mount = () => {
      if (!isTerminal()) return;
      if (document.querySelector(".daisy-guide-overlay")) {
        const existing = () => {
          if (requested === "open" || location.hash === "#daisy-assistant") {
            document.getElementById("daisy-assistant")?.scrollIntoView({ block: "start" });
          }
          requested = null;
        };
        existing();
        apkWindow.__solvexApkDaisy = {
          open: () =>
            document.getElementById("daisy-assistant")?.scrollIntoView({ block: "start" }),
          panel: () =>
            document.getElementById("daisy-assistant")?.scrollIntoView({ block: "start" }),
        };
        return;
      }
      const style = document.createElement("style");
      style.id = "solvex-apk-daisy-style";
      style.textContent = css;
      document.head.appendChild(style);
      host = document.createElement("div");
      host.id = "solvex-apk-daisy";
      host.setAttribute("data-daisy-overlay", "true");
      document.body.appendChild(host);
      root = createRoot(host);
      root.render(<ApkDaisy />);
      window.setTimeout(() => {
        if (requested === "open") apkWindow.__solvexApkDaisy?.open();
        if (requested === "panel") apkWindow.__solvexApkDaisy?.panel();
        requested = null;
      }, 50);
    };

    // The workspace can be lazy loaded. Wait briefly for its assistant on the home page.
    if (location.pathname === "/" && !document.getElementById("daisy-assistant")) {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        observer.disconnect();
        window.clearTimeout(timer);
        mount();
      };
      const observer = new MutationObserver(() => {
        if (document.getElementById("daisy-assistant")) finish();
      });
      observer.observe(document.body, { childList: true, subtree: true });
      const timer = window.setTimeout(finish, 4000);
    } else {
      mount();
    }
  }

  waiting = new MutationObserver(start);
  waiting.observe(document.documentElement, { childList: true, subtree: true });
  start();

  const terminalGuide = new MutationObserver(() => {
    if (!host) return;
    const existing = Array.from(document.querySelectorAll(".daisy-guide-overlay")).find(
      (element) => !element.hasAttribute("data-apk-daisy"),
    );
    if (!existing) return;
    terminalGuide.disconnect();
    root?.unmount();
    root = null;
    host.remove();
    host = null;
    document.getElementById("solvex-apk-daisy-style")?.remove();
    apkWindow.__solvexApkDaisy = {
      open: () => {
  const assistant = document.getElementById('daisy-assistant');
  if (assistant) assistant.scrollIntoView({ block: 'start' });
  else window.dispatchEvent(new Event('solvex:open-daisy-route-guide'));
},
      panel: () => {
  const assistant = document.getElementById('daisy-assistant');
  if (assistant) assistant.scrollIntoView({ block: 'start' });
  else window.dispatchEvent(new Event('solvex:open-daisy-route-guide'));
},
    };
  });
  terminalGuide.observe(document.documentElement, { childList: true, subtree: true });
}

install();
