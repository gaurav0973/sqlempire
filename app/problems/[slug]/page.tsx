import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getConcepts, getProblem, getSummaries, loadProblems } from "@/content/loader";
import { SECTIONS } from "@/content/schema";
import { CANVAS_SLUGS } from "@/lib/canvas";
import { FlowWorkspace } from "@/ui/canvas/flow-workspace";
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
  const title = `${p.title} (LeetCode ${p.leetcodeId}), visualized step by step`;
  const description = `Solve "${p.title}" from the LeetCode Top SQL 50 (${section.name}) and watch your query run clause by clause: ${p.concepts.slice(0, 4).join(", ")}. Free, no sign-up.`;
  return {
    title,
    description,
    alternates: { canonical: `/problems/${p.slug}` },
    openGraph: { title, description, url: `/problems/${p.slug}`, type: "article" },
  };
}

export default async function ProblemPage({ params }: PageProps<"/problems/[slug]">) {
  const { slug } = await params;
  const problem = getProblem(slug);
  if (!problem) notFound();
  const all = getSummaries();
  const i = all.findIndex((p) => p.slug === problem.slug);
  const nav = { prev: all[i - 1], next: all[i + 1] };
  const concepts = getConcepts(problem.concepts);
  // The canvas workspace is being rolled out one problem at a time.
  return CANVAS_SLUGS.has(problem.slug) ? (
    <FlowWorkspace problem={problem} concepts={concepts} nav={nav} />
  ) : (
    <ProblemWorkspace problem={problem} concepts={concepts} nav={nav} />
  );
}
