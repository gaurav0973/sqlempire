import { THEORY_TOPICS, type TheoryQuestion } from "@/content/schema";
import { ClosingCard, PageExplainer } from "../cross-links";
import { QuestionShell } from "../interview/question-item";

/** The theory questions, grouped by topic in the order a learner needs them. */
export function TheoryList({ questions }: { questions: TheoryQuestion[] }) {
  return (
    <div className="mx-auto w-full max-w-4xl p-6 sm:px-12 sm:pt-6 sm:pb-12">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-medium sm:text-center sm:text-3xl">Theory questions</h1>
        <p className="mx-auto max-w-3xl text-sm text-neutral-700 sm:text-center sm:text-base dark:text-neutral-400">
          The questions that are not queries, in order:{" "}
          <span className="highlight">each topic builds on the one before</span>.
        </p>
        <PageExplainer page="theory" />
      </div>
      <div className="mt-5 space-y-8">
        {THEORY_TOPICS.map((t, i) => {
          const list = questions.filter((q) => q.topic === t.slug);
          return (
            <section key={t.slug} id={t.slug} aria-labelledby={`topic-${t.slug}`}>
              <h2
                id={`topic-${t.slug}`}
                className="font-montserrat mb-3 text-base font-semibold sm:text-lg"
              >
                {i + 1}. {t.title}
              </h2>
              <div className="card-chai divide-border divide-y overflow-hidden">
                {list.map((q) => (
                  <QuestionShell
                    key={q.id}
                    id={`t-${q.id}`}
                    question={q.question}
                    answer={q.answer}
                    example={q.example}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <ClosingCard page="theory" />
    </div>
  );
}
