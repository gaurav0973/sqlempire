"use client";
import { useReducedMotion as useFramerReduced } from "framer-motion";

/** Reduced motion follows the operating-system setting. */
export function useReducedMotionPref(): boolean {
  return useFramerReduced() ?? false;
}
