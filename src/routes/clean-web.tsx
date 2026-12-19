import { createFileRoute } from "@tanstack/react-router";
import CleanWebConsole from "@/lib/solvex/clean-web/CleanWebConsole";

export const Route = createFileRoute("/clean-web")({
  component: CleanWebRoute,
});

function CleanWebRoute() {
  return <CleanWebConsole />;
}
