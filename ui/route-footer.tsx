"use client";
import { usePathname } from "next/navigation";
import { SiteFooter } from "./home/site-footer";

/** The pages that are plain lists or articles; the workspaces and the homepage have their own endings. */
const LIST_PAGES = /^\/(learn|problems|interview|theory)\/?$/;

/** The shared footer for the Learn, Practice, Interview and Theory list pages. */
export function RouteFooter() {
  const path = usePathname();
  return path && LIST_PAGES.test(path) ? <SiteFooter /> : null;
}
