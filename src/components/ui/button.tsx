import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex min-h-12 items-center justify-center gap-2 drawn border-2 px-5 py-3 text-center font-semibold leading-tight transition-[transform,box-shadow,background-color] disabled:opacity-60",
  {
    variants: {
      variant: {
        primary: "press border-ink bg-leaf text-white hover:bg-leaf-dark",
        dark: "press border-ink bg-ink text-white hover:bg-leaf-dark",
        outline: "border-ink bg-sheet text-ink hover:bg-lime-soft",
        quiet: "border-transparent px-3 text-ink underline underline-offset-4 hover:text-leaf",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);
export function Button({ className, variant, type = "button", ...props }: ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button type={type} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
