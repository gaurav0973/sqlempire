import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getProblem, loadProblems } from "@/content/loader";
import { problemView } from "@/content/views";
import { SECTIONS } from "@/content/schema";
import { ProblemWorkspace } from "@/ui/problem/problem-workspace";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadProblems().map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/problems/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = getProblem(slug);
  if (!p) return {};
  const section = SECTIONS.find((s) => s.id === p.section)!;
  const title = `${p.title} (LeetCode ${p.leetcodeId}), visualised step by step`;
  const description = `Solve "${p.title}" from the LeetCode Top SQL 50 (${section.name}) and watch your query run clause by clause: ${p.concepts.slice(0, 4).join(", ")}. Free to use.`;
  return {
    title,
    description,
    alternates: { canonical: `/problems/${p.slug}` },
    openGraph: { title, description, url: `/problems/${p.slug}`, type: "article" },
  };
}

export default async function ProblemPage({ params }: PageProps<"/problems/[slug]">) {
  const { slug } = await params;
  const view = problemView(slug);
  if (!view) notFound();
  const { problem, concepts, prev, next } = view;
  const nav = { prev: prev ?? undefined, next: next ?? undefined };
  return <ProblemWorkspace problem={problem} concepts={concepts} nav={nav} />;
}
