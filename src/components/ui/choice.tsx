import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A real radio or checkbox under a large label, so arrow keys, Space and screen readers work as normal. */
export function Choice(p: { type?: "radio" | "checkbox"; name: string; value: string | number; checked: boolean; onChange: () => void; children: ReactNode; className?: string }) {
  return (
    <label className={cn(
      "relative flex min-h-12 items-center justify-center drawn border-2 border-rule bg-sheet px-4 py-2 text-center font-medium transition-colors",
      "hover:border-ink has-checked:border-ink has-checked:bg-marker has-checked:font-semibold",
      "has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-moss", p.className)}>
      <input type={p.type ?? "radio"} name={p.name} value={p.value} checked={p.checked} onChange={p.onChange} className="absolute inset-0 size-full cursor-pointer appearance-none rounded-xl outline-none" />
      <span className="pointer-events-none relative">{p.children}</span>
    </label>
  );
}
export function Field({ legend, hint, children, className }: { legend: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-display text-lg font-semibold">{legend}</legend>
      {hint && <p className="mt-0.5 text-ink-soft">{hint}</p>}
      <div className={cn("mt-3 flex flex-wrap gap-2", className)}>{children}</div>
    </fieldset>
  );
}
