"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";
import type { ResultQuestionBreakdown } from "@/lib/exams/service";
import type { AnswerOption } from "@/lib/exams/palette";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

type FilterMode = "all" | "correct" | "incorrect" | "unanswered";

const OPTION_KEYS: AnswerOption[] = ["A", "B", "C", "D"];

export function ResultsBreakdownClient({
  questions,
}: {
  questions: ResultQuestionBreakdown[];
}) {
  const [filter, setFilter] = useState<FilterMode>("all");

  const counts = useMemo(
    () => ({
      all: questions.length,
      correct: questions.filter((q) => q.isCorrect === true).length,
      incorrect: questions.filter((q) => q.isCorrect === false).length,
      unanswered: questions.filter((q) => q.isCorrect === null).length,
    }),
    [questions]
  );

  const filtered = useMemo(() => {
    switch (filter) {
      case "correct":
        return questions.filter((q) => q.isCorrect === true);
      case "incorrect":
        return questions.filter((q) => q.isCorrect === false);
      case "unanswered":
        return questions.filter((q) => q.isCorrect === null);
      default:
        return questions;
    }
  }, [filter, questions]);

  const filterTabs: Array<{ key: FilterMode; label: string; count: number }> = [
    { key: "all", label: "All Questions", count: counts.all },
    { key: "incorrect", label: "Incorrect", count: counts.incorrect },
    { key: "correct", label: "Correct", count: counts.correct },
    { key: "unanswered", label: "Unanswered", count: counts.unanswered },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Answer Key &amp; Detailed Explanations
        </h2>
        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab.key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {tab.label} ({tab.count})
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-6 text-center text-sm text-muted-foreground">
          No questions match this filter.
        </div>
      ) : (
        filtered.map((item) => {
          const options: Record<AnswerOption, string> = {
            A: item.optionA,
            B: item.optionB,
            C: item.optionC,
            D: item.optionD,
          };

          const statusIcon =
            item.isCorrect === true ? (
              <CheckCircle2
                className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
                aria-hidden="true"
              />
            ) : item.isCorrect === false ? (
              <XCircle
                className="h-4 w-4 text-red-700 dark:text-red-400"
                aria-hidden="true"
              />
            ) : (
              <HelpCircle
                className="h-4 w-4 text-subtle-foreground"
                aria-hidden="true"
              />
            );

          return (
            <Card key={item.questionId}>
              <CardHeader className="border-b border-border pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {statusIcon}
                    <span className="font-mono text-sm font-bold text-foreground">
                      Question {item.order}
                    </span>
                    {item.sectionLabel ? (
                      <Badge variant="neutral">{item.sectionLabel}</Badge>
                    ) : null}
                  </div>
                  <span className="font-mono text-xs font-semibold text-foreground">
                    Marks:{" "}
                    {item.marksAwarded > 0
                      ? `+${item.marksAwarded}`
                      : item.marksAwarded}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 pt-5">
                <p className="whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base">
                  {item.questionText}
                </p>

                {item.questionImageUrl ? (
                  <div className="overflow-hidden rounded-md border border-border bg-surface p-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.questionImageUrl}
                      alt={`Illustration for question ${item.order}`}
                      className="max-h-72 w-auto object-contain"
                    />
                  </div>
                ) : null}

                <div className="grid gap-2 sm:grid-cols-2">
                  {OPTION_KEYS.map((key) => {
                    const isCorrectOption = item.correctOption === key;
                    const isSelectedOption = item.selectedOption === key;

                    let optionStyle = "border-border bg-background";
                    if (isCorrectOption) {
                      optionStyle =
                        "border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100";
                    } else if (isSelectedOption && !isCorrectOption) {
                      optionStyle =
                        "border-red-300 bg-red-50 text-red-950 dark:border-red-800 dark:bg-red-950/60 dark:text-red-100";
                    }

                    return (
                      <div
                        key={key}
                        className={`rounded-md border p-3 text-sm ${optionStyle}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="mr-1.5 font-mono font-bold">
                              {key}.
                            </span>
                            <span>{options[key]}</span>
                          </div>
                          <div className="flex shrink-0 gap-1 text-[11px] font-semibold">
                            {isCorrectOption ? (
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100">
                                Correct
                              </span>
                            ) : null}
                            {isSelectedOption ? (
                              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-slate-900 dark:bg-slate-700 dark:text-slate-100">
                                Your Answer
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-md border border-border bg-surface p-4 text-sm">
                  <p className="font-semibold text-foreground">Explanation</p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-muted-foreground">
                    {item.explanation.trim()
                      ? item.explanation
                      : "No detailed explanation has been added for this question yet."}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })
      )}
    </div>
  );
}

