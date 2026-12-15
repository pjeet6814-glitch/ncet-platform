"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  RotateCcw,
  Search,
  X,
  XCircle,
} from "lucide-react";
import {
  formatCategoryLabel,
  type PracticeQuestionItem,
} from "@/lib/practice/filter";
import type {
  PracticeCategoryStat,
  PracticeSubjectStat,
  PracticeTopicStat,
} from "@/lib/practice/service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

type OptionKey = "A" | "B" | "C" | "D";

interface QuestionAttemptState {
  selectedOption?: OptionKey;
  loading?: boolean;
  error?: string;
  result?: {
    mode: "check" | "reveal";
    isCorrect: boolean | null;
    correctOption: OptionKey;
    explanation: string;
    sourceReference: string;
  };
}

interface PracticeWorkspaceClientProps {
  totalPublishedCount: number;
  categories: PracticeCategoryStat[];
  subjects: PracticeSubjectStat[];
  topics: PracticeTopicStat[];
  questions: PracticeQuestionItem[];
  pagination: {
    page: number;
    totalPages: number;
    totalItems: number;
    pageSize: number;
  };
  activeFilters: {
    category: string;
    subjectId: string;
    topicId: string;
    difficulty: string;
    query: string;
  };
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

export function PracticeWorkspaceClient({
  totalPublishedCount,
  categories,
  subjects,
  topics,
  questions,
  pagination,
  activeFilters,
}: PracticeWorkspaceClientProps) {
  const router = useRouter();
  const [searchInput, setSearchInput] = useState(activeFilters.query);
  const [attemptState, setAttemptState] = useState<
    Record<string, QuestionAttemptState>
  >({});

  const visibleSubjects = activeFilters.category
    ? subjects.filter((s) => s.sectionCategory === activeFilters.category)
    : subjects;

  const visibleTopics = activeFilters.subjectId
    ? topics.filter((t) => t.subjectId === activeFilters.subjectId)
    : activeFilters.category
      ? topics.filter((t) =>
          visibleSubjects.some((s) => s.id === t.subjectId)
        )
      : [];

  function navigateWithFilters(
    updates: Partial<{
      category: string;
      subjectId: string;
      topicId: string;
      difficulty: string;
      query: string;
      page: number;
    }>
  ) {
    const next = {
      category: updates.category ?? activeFilters.category,
      subjectId: updates.subjectId ?? activeFilters.subjectId,
      topicId: updates.topicId ?? activeFilters.topicId,
      difficulty: updates.difficulty ?? activeFilters.difficulty,
      query: updates.query ?? activeFilters.query,
      page: updates.page ?? 1,
    };

    const params = new URLSearchParams();
    if (next.category) params.set("category", next.category);
    if (next.subjectId) params.set("subjectId", next.subjectId);
    if (next.topicId) params.set("topicId", next.topicId);
    if (next.difficulty) params.set("difficulty", next.difficulty);
    if (next.query.trim()) params.set("q", next.query.trim());
    if (next.page > 1) params.set("page", String(next.page));

    const qs = params.toString();
    router.push(qs ? `/practice?${qs}` : "/practice");
  }

  function handleSelectOption(questionId: string, option: OptionKey) {
    setAttemptState((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        selectedOption: option,
        error: undefined,
      },
    }));
  }

  async function handleVerifyQuestion(
    questionId: string,
    mode: "check" | "reveal"
  ) {
    const current = attemptState[questionId];
    if (mode === "check" && !current?.selectedOption) {
      setAttemptState((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          error: "Select an option before checking your answer.",
        },
      }));
      return;
    }

    setAttemptState((prev) => ({
      ...prev,
      [questionId]: {
        ...prev[questionId],
        loading: true,
        error: undefined,
      },
    }));

    try {
      const response = await fetch("/api/practice/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId,
          mode,
          selectedOption:
            mode === "check" ? current?.selectedOption : undefined,
        }),
      });

      const data = (await response.json()) as {
        error?: string;
        mode?: "check" | "reveal";
        isCorrect?: boolean | null;
        correctOption?: OptionKey;
        explanation?: string;
        sourceReference?: string;
      };

      if (!response.ok || !data.correctOption) {
        setAttemptState((prev) => ({
          ...prev,
          [questionId]: {
            ...prev[questionId],
            loading: false,
            error: data.error ?? "Unable to check this question right now.",
          },
        }));
        return;
      }

      setAttemptState((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          loading: false,
          error: undefined,
          result: {
            mode: data.mode ?? mode,
            isCorrect: data.isCorrect ?? null,
            correctOption: data.correctOption!,
            explanation: data.explanation ?? "",
            sourceReference: data.sourceReference ?? "",
          },
        },
      }));
    } catch {
      setAttemptState((prev) => ({
        ...prev,
        [questionId]: {
          ...prev[questionId],
          loading: false,
          error: "Network error while verifying answer. Please try again.",
        },
      }));
    }
  }

  function handleResetQuestion(questionId: string) {
    setAttemptState((prev) => {
      const copy = { ...prev };
      delete copy[questionId];
      return copy;
    });
  }

  // Session progress across checked questions in current browser session
  const checkedEntries = Object.values(attemptState).filter(
    (s) => s.result?.mode === "check" && s.result.isCorrect !== null
  );
  const sessionCheckedCount = checkedEntries.length;
  const sessionCorrectCount = checkedEntries.filter(
    (s) => s.result?.isCorrect === true
  ).length;
  const sessionAccuracy =
    sessionCheckedCount > 0
      ? Math.round((sessionCorrectCount / sessionCheckedCount) * 100)
      : null;

  const hasActiveFilter = Boolean(
    activeFilters.category ||
      activeFilters.subjectId ||
      activeFilters.topicId ||
      activeFilters.difficulty ||
      activeFilters.query
  );

  const startNum =
    pagination.totalItems === 0
      ? 0
      : (pagination.page - 1) * pagination.pageSize + 1;
  const endNum = Math.min(
    pagination.page * pagination.pageSize,
    pagination.totalItems
  );

  return (
    <div className="space-y-6">
      {/* Subject Category Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            navigateWithFilters({
              category: "",
              subjectId: "",
              topicId: "",
              page: 1,
            })
          }
          className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
            !activeFilters.category
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
          }`}
        >
          All Categories ({totalPublishedCount})
        </button>

        {categories.map((cat) => {
          const isSelected = activeFilters.category === cat.value;
          return (
            <button
              key={cat.value}
              type="button"
              onClick={() =>
                navigateWithFilters({
                  category: cat.value,
                  subjectId: "",
                  topicId: "",
                  page: 1,
                })
              }
              className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
              }`}
            >
              {cat.label} ({cat.questionCount})
            </button>
          );
        })}
      </div>

      {/* Detailed Subject / Topic / Difficulty / Keyword Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          navigateWithFilters({ query: searchInput, page: 1 });
        }}
        className="grid gap-4 rounded-lg border border-border bg-surface p-4 md:grid-cols-12"
      >
        <div className="space-y-1.5 md:col-span-3">
          <Label htmlFor="practice-subject">Subject</Label>
          <Select
            id="practice-subject"
            value={activeFilters.subjectId}
            onChange={(e) =>
              navigateWithFilters({
                subjectId: e.target.value,
                topicId: "",
                page: 1,
              })
            }
          >
            <option value="">
              All Subjects ({visibleSubjects.length})
            </option>
            {visibleSubjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name} ({subject.questionCount})
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5 md:col-span-3">
          <Label htmlFor="practice-topic">Topic</Label>
          <Select
            id="practice-topic"
            value={activeFilters.topicId}
            disabled={!activeFilters.subjectId && visibleTopics.length === 0}
            onChange={(e) =>
              navigateWithFilters({
                topicId: e.target.value,
                page: 1,
              })
            }
          >
            <option value="">
              {activeFilters.subjectId
                ? `All Topics (${visibleTopics.length})`
                : "Select a subject for topics"}
            </option>
            {visibleTopics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.name} ({topic.questionCount})
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5 md:col-span-2">
          <Label htmlFor="practice-difficulty">Difficulty</Label>
          <Select
            id="practice-difficulty"
            value={activeFilters.difficulty}
            onChange={(e) =>
              navigateWithFilters({
                difficulty: e.target.value,
                page: 1,
              })
            }
          >
            <option value="">All Levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </Select>
        </div>

        <div className="space-y-1.5 md:col-span-4">
          <Label htmlFor="practice-search">Search Questions</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
                aria-hidden="true"
              />
              <Input
                id="practice-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Keyword, option, or QID..."
                className="pl-9 pr-8"
              />
              {searchInput ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    if (activeFilters.query) {
                      navigateWithFilters({ query: "", page: 1 });
                    }
                  }}
                  aria-label="Clear question search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            <Button type="submit" variant="primary" size="md">
              Search
            </Button>
          </div>
        </div>
      </form>

      {/* Session Tracker + Count Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3 text-xs sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3 text-muted-foreground">
          <span>
            Showing{" "}
            <strong className="font-semibold text-foreground">
              {startNum}–{endNum}
            </strong>{" "}
            of{" "}
            <strong className="font-semibold text-foreground">
              {pagination.totalItems}
            </strong>{" "}
            matching questions
          </span>
          {hasActiveFilter ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push("/practice");
              }}
              className="font-semibold text-primary hover:underline"
            >
              Reset all filters
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-muted-foreground">
          <span>
            Current Session:{" "}
            <strong className="text-foreground">{sessionCheckedCount}</strong>{" "}
            checked
          </span>
          <span>
            Correct:{" "}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {sessionCorrectCount}
            </strong>
          </span>
          <span>
            Accuracy:{" "}
            <strong className="text-foreground">
              {sessionAccuracy !== null ? `${sessionAccuracy}%` : "N/A"}
            </strong>
          </span>
        </div>
      </div>

      {/* Questions Feed or Empty State */}
      {questions.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center sm:p-12">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background text-primary">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-foreground">
            No published questions match these filters
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
            Try switching to another topic, clearing your search keyword, or
            selecting All Categories to browse all {totalPublishedCount} published
            NCET questions.
          </p>
          {hasActiveFilter ? (
            <div className="mt-5">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearchInput("");
                  router.push("/practice");
                }}
              >
                Show All Published Questions
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          {questions.map((question, idx) => {
            const qNum = startNum + idx;
            const state = attemptState[question.id];
            const result = state?.result;
            const optionValues: Record<OptionKey, string> = {
              A: question.optionA,
              B: question.optionB,
              C: question.optionC,
              D: question.optionD,
            };

            return (
              <Card key={question.id}>
                <CardHeader className="border-b border-border pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        Q. {qNum}
                      </span>
                      <Badge variant="primary">{question.subjectName}</Badge>
                      {question.topicName ? (
                        <Badge variant="outline">{question.topicName}</Badge>
                      ) : null}
                      <Badge variant="neutral">
                        {formatCategoryLabel(question.sectionCategory)}
                      </Badge>
                      <Badge variant="neutral">{question.difficulty}</Badge>
                    </div>

                    {result ? (
                      result.mode === "reveal" ? (
                        <Badge variant="primary">
                          Key: {result.correctOption}
                        </Badge>
                      ) : result.isCorrect ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Correct
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300">
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Incorrect (Key: {result.correctOption})
                        </span>
                      )
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 pt-4">
                  <p className="whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base">
                    {question.questionText}
                  </p>

                  {question.questionImageUrl ? (
                    <div className="overflow-hidden rounded-md border border-border bg-surface p-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={question.questionImageUrl}
                        alt={`Figure for question ${qNum}`}
                        className="max-h-80 w-auto object-contain"
                      />
                    </div>
                  ) : null}

                  <fieldset
                    disabled={Boolean(result) || Boolean(state?.loading)}
                    className="grid gap-2.5 sm:grid-cols-2"
                  >
                    <legend className="sr-only">
                      Options for question {qNum}
                    </legend>
                    {OPTION_KEYS.map((key) => {
                      const isSelected = state?.selectedOption === key;
                      const isCorrectKey = result?.correctOption === key;
                      const isWrongSelected =
                        result && isSelected && !isCorrectKey;

                      let rowStyle =
                        "border-border bg-background text-foreground hover:bg-surface";
                      if (result) {
                        if (isCorrectKey) {
                          rowStyle =
                            "border-emerald-400 bg-emerald-50/70 text-foreground dark:border-emerald-700 dark:bg-emerald-950/40";
                        } else if (isWrongSelected) {
                          rowStyle =
                            "border-red-400 bg-red-50/70 text-foreground dark:border-red-700 dark:bg-red-950/40";
                        } else {
                          rowStyle = "border-border bg-surface/40 text-muted-foreground";
                        }
                      } else if (isSelected) {
                        rowStyle =
                          "border-primary bg-accent-soft/70 text-foreground";
                      }

                      return (
                        <label
                          key={key}
                          className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3.5 text-sm transition-colors ${rowStyle} ${
                            result ? "cursor-default" : ""
                          }`}
                        >
                          <input
                            type="radio"
                            name={`practice-${question.id}`}
                            value={key}
                            checked={isSelected}
                            onChange={() => handleSelectOption(question.id, key)}
                            className="mt-0.5 h-4 w-4 accent-primary"
                          />
                          <span className="font-mono text-xs font-bold text-primary">
                            {key}.
                          </span>
                          <span className="flex-1 leading-relaxed">
                            {optionValues[key]}
                          </span>
                        </label>
                      );
                    })}
                  </fieldset>

                  {state?.error ? (
                    <p
                      role="alert"
                      className="text-xs font-medium text-red-600 dark:text-red-400"
                    >
                      {state.error}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {!result ? (
                      <>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={Boolean(state?.loading)}
                          onClick={() =>
                            handleVerifyQuestion(question.id, "check")
                          }
                        >
                          {state?.loading ? "Checking..." : "Check Answer"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={Boolean(state?.loading)}
                          onClick={() =>
                            handleVerifyQuestion(question.id, "reveal")
                          }
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Reveal Answer &amp; Explanation
                        </Button>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handleResetQuestion(question.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Try Again
                      </Button>
                    )}
                  </div>

                  {result ? (
                    <div className="space-y-2 rounded-md border border-border bg-surface p-4 text-sm">
                      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                        Explanation · Correct Option {result.correctOption}
                      </p>
                      <p className="whitespace-pre-line leading-relaxed text-foreground">
                        {result.explanation ||
                          "No detailed explanation recorded for this question."}
                      </p>
                      {result.sourceReference ? (
                        <p className="pt-1 font-mono text-[11px] text-subtle-foreground">
                          Source: {result.sourceReference}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Pagination Bar */}
      {pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between gap-4 border-t border-border pt-6">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1}
            onClick={() =>
              navigateWithFilters({ page: pagination.page - 1 })
            }
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </Button>

          <span className="font-mono text-xs text-muted-foreground">
            Page {pagination.page} of {pagination.totalPages}
          </span>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pagination.page >= pagination.totalPages}
            onClick={() =>
              navigateWithFilters({ page: pagination.page + 1 })
            }
          >
            Next
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

