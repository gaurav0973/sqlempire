import type { Metadata } from "next";
import { getSummaries } from "@/content/loader";
import { CampaignMap } from "@/ui/campaign-map";

export const metadata: Metadata = {
  title: "Campaign map — 50 SQL levels",
  description: "All 50 SQL Empire levels across seven territories: SELECT, joins, aggregates, grouping, CASE, subqueries, strings, dates and window functions.",
  alternates: { canonical: "/learn" },
};

export default function LearnPage() {
  return <CampaignMap levels={getSummaries()} />;
}
