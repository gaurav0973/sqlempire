import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getLesson,
  getLessonSummaries,
  getSummaries,
  loadLessons,
  toPublicLesson,
} from "@/content/loader";
import { LearnWorkspace } from "@/ui/learn/learn-workspace";
import { getCatchesFor } from "@/content/questions";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLessons().map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const l = getLesson(slug);
  if (!l) return {};
  const title = `${l.title}: a visual SQL lesson`;
  return {
    title,
    description: `${l.summary} Learn it step by step on a live canvas. Free to use.`,
    alternates: { canonical: `/learn/${l.slug}` },
    openGraph: { title, description: l.summary, url: `/learn/${l.slug}`, type: "article" },
  };
}

export default async function LessonPage({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const all = getLessonSummaries();
  const i = all.findIndex((l) => l.slug === lesson.slug);
  const problems = getSummaries();
  const practice = lesson.practice
    .map((s) => problems.find((p) => p.slug === s))
    .filter((p): p is NonNullable<typeof p> => !!p);
  return (
    <LearnWorkspace
      lesson={toPublicLesson(lesson)}
      total={all.length}
      nav={{ prev: all[i - 1], next: all[i + 1] }}
      practice={practice}
      interview={await getCatchesFor(lesson.slug)}
    />
  );
}
