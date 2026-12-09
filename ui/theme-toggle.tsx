"use client";
import { setThemePref, useThemePref, type ThemePref } from "./theme";
import { Monitor, Moon, Sun } from "./icons";

const order: ThemePref[] = ["system", "light", "dark"];
const labels: Record<ThemePref, string> = { system: "Theme: system", light: "Theme: light", dark: "Theme: dark" };

export function ThemeToggle() {
  const pref = useThemePref();
  const next = order[(order.indexOf(pref) + 1) % order.length]!;
  const Icon = pref === "light" ? Sun : pref === "dark" ? Moon : Monitor;
  return (
    <button
      type="button"
      onClick={() => setThemePref(next)}
      aria-label={`${labels[pref]}. Switch to ${next}.`}
      title={labels[pref]}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink hover:bg-surface-2"
    >
      <Icon />
    </button>
  );
}
