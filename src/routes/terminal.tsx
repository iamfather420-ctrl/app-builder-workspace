import { createFileRoute } from "@tanstack/react-router";
import { RuntimeStatus } from "@/components/runtime-status";
import { TerminalApp } from "@/components/solvex/terminal-app";

export const Route = createFileRoute("/terminal")({ component: TerminalPage });

function TerminalPage() {
  return (
    <div className="min-h-dvh bg-void">
      <RuntimeStatus />
      <TerminalApp />
    </div>
  );
}