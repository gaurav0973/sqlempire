"use client";
import { createContext, useContext, type ComponentType } from "react";
import { Book, Grid, Help, List, Server, Sliders, Terminal, Users } from "../icons";

export type Tab =
  "overview" | "users" | "submissions" | "questions" | "content" | "site" | "system" | "audit";

export const TABS: {
  id: Tab;
  label: string;
  hint: string;
  Icon: ComponentType<{ size?: number }>;
}[] = [
  { id: "overview", label: "Overview", hint: "How the site is doing", Icon: Grid },
  { id: "users", label: "People", hint: "Learners and what they have done", Icon: Users },
  {
    id: "submissions",
    label: "Submissions",
    hint: "Every query that was submitted",
    Icon: Terminal,
  },
  { id: "questions", label: "Questions", hint: "Edit theory questions and catches", Icon: Help },
  { id: "content", label: "Content", hint: "How problems and lessons are doing", Icon: Book },
  { id: "site", label: "Site", hint: "The announcement banner", Icon: Sliders },
  { id: "system", label: "System", hint: "Database and settings health", Icon: Server },
  { id: "audit", label: "Log", hint: "What admins have done", Icon: List },
];

const Ctx = createContext<(tab: Tab) => void>(() => {});
export const AdminNavProvider = Ctx.Provider;
/** Jump to another dashboard section from inside one (a stat card, a quick action). */
export const useAdminGo = () => useContext(Ctx);
