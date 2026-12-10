import { lessonTopic, type LessonSummary, type ProblemSummary } from "@/content/schema";
import { Footer } from "../chai/blocks/landing";

/** The homepage footer: the wordmark, then links to the lessons, the problems and the source plan. */
export function SiteFooter({
  lessons,
  problems,
}: {
  lessons: LessonSummary[];
  problems: ProblemSummary[];
}) {
  return (
    <Footer
      logo={<span className="font-onest text-xl font-medium tracking-tight">SQL Empire</span>}
      tagline="Visual SQL practice, from the first query"
      sections={[
        {
          title: "Learn",
          links: [
            { label: "All lessons", href: "/learn" },
            ...lessons.map((l) => ({ label: lessonTopic(l), href: `/learn/${l.slug}` })),
          ],
        },
        {
          title: "Practice",
          links: [
            { label: "All problems", href: "/problems" },
            { label: "Interview questions", href: "/interview" },
            { label: "Theory questions", href: "/theory" },
            { label: "First problem", href: `/problems/${problems[0]!.slug}` },
          ],
        },
        {
          title: "Source",
          links: [
            {
              label: "Top SQL 50 on LeetCode",
              href: "https://leetcode.com/studyplan/top-sql-50/",
              external: true,
            },
          ],
        },
      ]}
    />
  );
}
