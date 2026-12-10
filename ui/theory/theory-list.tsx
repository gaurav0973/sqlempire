import { THEORY_TOPICS, type TheoryQuestion } from "@/content/schema";
import { ClosingCard, PageExplainer } from "../cross-links";
import { QuestionShell } from "../interview/question-item";

/** The theory questions, grouped by topic in the order a learner needs them. */
export function TheoryList({ questions }: { questions: TheoryQuestion[] }) {
  return (
    <div className="mx-auto w-full max-w-4xl p-6 sm:p-12">
      <div className="space-y-3">
        <h1 className="text-2xl font-medium sm:text-center sm:text-3xl">Theory questions</h1>
        <p className="mx-auto max-w-3xl text-base text-neutral-700 sm:text-center sm:text-lg dark:text-neutral-400">
          The questions that are not queries: keys, transactions, indexes and scaling. Read in
          order, <span className="highlight">each topic builds on the one before</span>.
        </p>
        <PageExplainer page="theory" />
      </div>
      <nav aria-label="Topics" className="mt-8 flex flex-wrap gap-2 sm:justify-center">
        {THEORY_TOPICS.map((t) => (
          <a
            key={t.slug}
            href={`#${t.slug}`}
            className="hover:text-brand text-ink-muted border-border rounded-full border px-3 py-1 text-xs transition-colors duration-200"
          >
            {t.title}
          </a>
        ))}
      </nav>
      <div className="mt-8 space-y-8">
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
