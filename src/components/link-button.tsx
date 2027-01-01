import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import type { PlanLink } from "@/lib/contracts/link";
import { cn } from "@/lib/utils";

export function LinkButton({ link, about, variant = "outline", className }: { link: PlanLink; about: string; variant?: "dark" | "outline"; className?: string }) {
  return (
    <a href={link.url} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant }), "px-4", className)}>
      {link.label}<span className="sr-only"> for {about}, opens in a new tab</span><ArrowUpRight aria-hidden className="size-4 shrink-0" />
    </a>
  );
}
