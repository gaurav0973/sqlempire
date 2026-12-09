import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLevel, getSummaries, loadLevels } from "@/content/loader";
import { TERRITORIES } from "@/content/schema";
import { LevelPlayer } from "@/ui/level/level-player";
import { Tutorial } from "@/ui/level/tutorial";

export const dynamicParams = false;

export function generateStaticParams() {
  return loadLevels().map((l) => ({ id: String(l.id) }));
}

export async function generateMetadata({ params }: PageProps<"/level/[id]">): Promise<Metadata> {
  const { id } = await params;
  const level = getLevel(Number(id));
  if (!level) return {};
  const territory = TERRITORIES.find((t) => t.id === level.territory)!;
  const title = level.id === 0 ? "What is a table? Interactive SQL intro" : `Level ${level.id}: ${level.title} — ${level.concepts.slice(0, 3).join(", ")}`;
  const description = `${level.task} Learn ${level.concepts.join(", ")} in ${territory.name} with a step-by-step SQL visualizer. Free, no sign-up.`;
  return {
    title,
    description,
    alternates: { canonical: `/level/${level.id}` },
    openGraph: { title: `${level.title} · SQL Empire`, description, url: `/level/${level.id}`, type: "article" },
  };
}

export default async function LevelPage({ params }: PageProps<"/level/[id]">) {
  const { id } = await params;
  const level = getLevel(Number(id));
  if (!level || String(level.id) !== id) notFound();
  const all = getSummaries();
  const i = all.findIndex((l) => l.id === level.id);
  const nav = { prev: all[i - 1], next: all[i + 1] };
  return level.kind === "tutorial" ? <Tutorial level={level} next={nav.next} /> : <LevelPlayer level={level} nav={nav} />;
}
