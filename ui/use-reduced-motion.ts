"use client";
import { useReducedMotion as useFramerReduced } from "framer-motion";
import { useProgress } from "@/store/use-progress";

/** Reduced motion = the OS setting, unless the learner overrides it in settings. */
export function useReducedMotionPref(): boolean {
  const os = useFramerReduced() ?? false;
  const pref = useProgress((s) => s.state.settings.reducedMotion);
  return pref === "on" ? true : pref === "off" ? false : os;
}
