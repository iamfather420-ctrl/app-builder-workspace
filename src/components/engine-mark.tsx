import { ENGINE_EXPANSION, ENGINE_LETTERS } from "@/lib/solvex/identity";
import { cn } from "@/lib/utils";

export function EngineExpansion({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-2 sm:grid-cols-4",
        compact && "gap-1.5",
        className,
      )}
    >
      {ENGINE_LETTERS.map((item, i) => (
        <li
          key={`${item.letter}-${item.word}`}
          className="rounded-lg bg-surface px-3 py-2.5 hairline"
          style={{ animationDelay: `${i * 40}ms` }}
        >
          <p className="font-display text-xl font-extrabold leading-none text-stamp">
            {item.letter}
          </p>
          <p className="mt-1 font-mono text-2xs uppercase tracking-kicker text-muted">
            {item.word}
          </p>
        </li>
      ))}
    </ul>
  );
}

export function EngineLine({ className }: { className?: string }) {
  return (
    <p className={cn("max-w-xl text-sm leading-relaxed text-muted", className)}>
      {ENGINE_EXPANSION}
    </p>
  );
}
