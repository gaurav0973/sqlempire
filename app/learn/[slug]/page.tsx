import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLesson, getLessonSummaries, loadLessons } from "@/content/loader";
import { lessonView } from "@/content/views";
import { LearnWorkspace } from "@/ui/learn/learn-workspace";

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
  const view = await lessonView(slug);
  if (!view) notFound();
  const { lesson, practice, interview, prev, next } = view;
  return (
    <LearnWorkspace
      lesson={lesson}
      total={getLessonSummaries().length}
      nav={{ prev: prev ?? undefined, next: next ?? undefined }}
      practice={practice}
      interview={interview}
    />
  );
}
