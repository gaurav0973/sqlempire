import type { Metadata } from "next";
import { loadTheory } from "@/content/loader";
import { Backdrop } from "@/ui/chai/backdrop";
import { TheoryList } from "@/ui/theory/theory-list";

export const metadata: Metadata = {
  title: "SQL theory interview questions: keys, ACID, indexes and scaling",
  description:
    "The database theory questions interviewers ask, in a sensible order: keys, normalisation, transactions and isolation, indexes, query performance, scaling and SQL injection, each with a short answer.",
  alternates: { canonical: "/theory" },
};

export default function TheoryPage() {
  return (
    <div className="relative">
      <Backdrop />
      <TheoryList questions={loadTheory()} />
    </div>
  );
}
