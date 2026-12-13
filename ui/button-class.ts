import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * ChaiUI button classes (chaicode.com's buttons), usable from server and client components alike.
 * - `solid`: the one main action on a screen (white on dark, asymmetric corners).
 * - `outline`: beside it (mirrored corners).
 * - `soft`: buttons inside panels (shadcn default).
 * - `ghost`: toolbar actions.
 * There is no colour prop on purpose: orange never fills a button.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 text-sm font-medium whitespace-nowrap transition-colors duration-200 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        soft: "rounded-md bg-primary font-semibold text-primary-foreground hover:bg-primary/90",
        solid:
          "btn-asym bg-neutral-900 text-white hover:bg-black dark:bg-white dark:text-black dark:hover:bg-neutral-200",
        outline:
          "btn-asym-mirror border border-neutral-200 bg-transparent text-foreground hover:bg-neutral-100 dark:border-white/10 dark:hover:bg-black/90",
        ghost:
          "rounded-md text-foreground hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50",
      },
      size: {
        sm: "h-8 gap-1.5 px-3",
        md: "h-9 px-4",
        lg: "h-10 px-6",
      },
    },
  },
);

export type ButtonVariant = "solid" | "outline" | "soft" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export function buttonClass(variant: ButtonVariant = "soft", size: ButtonSize = "md", extra = "") {
  return cn(buttonVariants({ variant, size }), "select-none", extra);
}
