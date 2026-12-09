import { cn } from "@/lib/utils";
import { buttonVariants } from "./chai/ui/button";

/**
 * ChaiUI button classes, usable from server and client components alike.
 * - `solid`: the one main action on a screen (white on dark, asymmetric corners).
 * - `outline`: beside it (mirrored corners).
 * - `soft`: buttons inside panels (shadcn default).
 * - `ghost`: toolbar actions.
 */
export type ButtonVariant = "solid" | "outline" | "soft" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

export function buttonClass(variant: ButtonVariant = "soft", size: ButtonSize = "md", extra = "") {
  return cn(buttonVariants({ variant, size }), "select-none", extra);
}
