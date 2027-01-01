"use client";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { usePlanner } from "./store";

/** Starting from the home page always means a new plan, not the last one's results. */
export function StartLink() {
  const startOver = usePlanner((s) => s.startOver);
  return <Link href="/plan" onClick={startOver} className={cn(buttonVariants(), "min-h-14 px-7 text-lg")}>Plan my last-minute outing</Link>;
}
