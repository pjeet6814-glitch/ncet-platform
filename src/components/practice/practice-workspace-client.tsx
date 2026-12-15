"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  Loader2,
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
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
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
  activeSelection: {
    category: string;
    subjectId: string;
    topicId: string;
    difficulty: string;
  };
}

const OPTION_KEYS: OptionKey[] = ["A", "B", "C", "D"];

function syncUrlParams(paramsObj: Record<string, string>) {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(paramsObj)) {
    if (v) params.set(k, v);
  }
  const qs = params.toString();
  const nextUrl = qs ? `/practice?${qs}` : "/practice";
  window.history.replaceState(null, "", nextUrl);
}

export function PracticeWorkspaceClient({
  totalPublishedCount,
  categories,
  subjects,
  topics,
  questions: initialQuestions,
  activeSelection,
}: PracticeWorkspaceClientProps) {
  const [subjectSearch, setSubjectSearch] = useState("");
  const [selectedCategoryTab, setSelectedCategoryTab] = useState(
    activeSelection.category
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    activeSelection.subjectId
  );
  const [selectedTopicId, setSelectedTopicId] = useState(
    activeSelection.topicId
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState(
    activeSelection.difficulty
  );

  const [questions, setQuestions] =
    useState<PracticeQuestionItem[]>(initialQuestions);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [attemptState, setAttemptState] = useState<
    Record<string, QuestionAttemptState>
  >({});

  const activeRequestId = useRef(0);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId]
  );

  const subjectTopics = useMemo(
    () =>
      selectedSubject
        ? topics.filter((t) => t.subjectId === selectedSubject.id)
        : [],
    [topics, selectedSubject]
  );

  const selectedTopic = useMemo(() => {
    if (!selectedTopicId || selectedTopicId === "all") {
      return null;
    }
    return subjectTopics.find((t) => t.id === selectedTopicId) ?? null;
  }, [subjectTopics, selectedTopicId]);

  const isStep3 = Boolean(selectedSubject && selectedTopicId);
  const isStep2 = Boolean(selectedSubject && !selectedTopicId);

  const filteredSubjects = useMemo(() => {
    const tokens = subjectSearch
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);
    return subjects.filter((s) => {
      if (selectedCategoryTab && s.sectionCategory !== selectedCategoryTab) {
        return false;
      }
      if (tokens.length > 0) {
        const hay = `${s.name} ${formatCategoryLabel(s.sectionCategory)}`.toLowerCase();
        if (!tokens.every((t) => hay.includes(t))) return false;
      }
      return true;
    });
  }, [subjects, selectedCategoryTab, subjectSearch]);

  function goToSubjectsStep() {
    activeRequestId.current++;
    setSelectedSubjectId("");
    setSelectedTopicId("");
    setSelectedDifficulty("");
    setQuestions([]);
    setLoadError(null);
    setLoadingQuestions(false);
    setCurrentIndex(0);
    syncUrlParams({ category: selectedCategoryTab });
  }

  function goToTopicsStep(subjectId: string) {
    activeRequestId.current++;
    setSelectedSubjectId(subjectId);
    setSelectedTopicId("");
    setSelectedDifficulty("");
    setQuestions([]);
    setLoadError(null);
    setLoadingQuestions(false);
    setCurrentIndex(0);
    syncUrlParams({ subjectId });
  }

  async function startTopicPractice(
    subjectId: string,
    topicId: string,
    difficulty = ""
  ) {
    const reqId = ++activeRequestId.current;
    setSelectedSubjectId(subjectId);
    setSelectedTopicId(topicId);
    setSelectedDifficulty(difficulty);
    setCurrentIndex(0);
    setLoadError(null);
    setLoadingQuestions(true);
    syncUrlParams({ subjectId, topicId, difficulty });

    try {
      const qs = new URLSearchParams({ subjectId, topicId });
      if (difficulty) qs.set("difficulty", difficulty);

      const res = await fetch(`/api/practice/questions?${qs.toString()}`);
      const data = (await res.json()) as {
        questions?: PracticeQuestionItem[];
        error?: string;
      };

      if (activeRequestId.current !== reqId) return;

      if (!res.ok || !Array.isArray(data.questions)) {
        setQuestions([]);
        setLoadError(
          data.error ?? "Unable to load questions for this topic right now."
        );
      } else {
        setQuestions(data.questions);
      }
    } catch {
      if (activeRequestId.current !== reqId) return;
      setQuestions([]);
      setLoadError("Network error while loading questions. Please try again.");
    } finally {
      if (activeRequestId.current === reqId) {
        setLoadingQuestions(false);
      }
    }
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

  const checkedInSet = questions.filter((q) => {
    const s = attemptState[q.id];
    return s?.result?.mode === "check" && s.result.isCorrect !== null;
  });
  const sessionCheckedCount = checkedInSet.length;
  const sessionCorrectCount = checkedInSet.filter(
    (q) => attemptState[q.id]?.result?.isCorrect === true
  ).length;
  const sessionAccuracy =
    sessionCheckedCount > 0
      ? Math.round((sessionCorrectCount / sessionCheckedCount) * 100)
      : null;

  const safeIndex = Math.min(currentIndex, Math.max(0, questions.length - 1));
  const currentQuestion = questions[safeIndex] ?? null;

  return (
    <div className="space-y-6">
      {/* 3-Step Breadcrumb Strip */}
      <nav
        aria-label="Practice workflow steps"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-4 py-3 text-xs sm:text-sm"
      >
        <button
          type="button"
          onClick={goToSubjectsStep}
          className={`inline-flex items-center gap-1.5 font-medium ${
            !selectedSubject
              ? "font-semibold text-primary"
              : "text-muted-foreground hover:text-primary hover:underline"
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-current font-mono text-[11px]">
            1
          </span>
          Select Subject
        </button>

        <ChevronRight
          className="h-4 w-4 text-subtle-foreground"
          aria-hidden="true"
        />

        <button
          type="button"
          disabled={!selectedSubject}
          onClick={() => {
            if (selectedSubject) goToTopicsStep(selectedSubject.id);
          }}
          className={`inline-flex items-center gap-1.5 font-medium ${
            isStep2
              ? "font-semibold text-primary"
              : selectedSubject
                ? "text-muted-foreground hover:text-primary hover:underline"
                : "cursor-not-allowed text-subtle-foreground"
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-current font-mono text-[11px]">
            2
          </span>
          {selectedSubject ? selectedSubject.name : "Select Topic / Chapter"}
        </button>

        <ChevronRight
          className="h-4 w-4 text-subtle-foreground"
          aria-hidden="true"
        />

        <span
          className={`inline-flex items-center gap-1.5 font-medium ${
            isStep3 ? "font-semibold text-primary" : "text-subtle-foreground"
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-current font-mono text-[11px]">
            3
          </span>
          {isStep3
            ? selectedTopic?.name ?? "All Topics (One by One)"
            : "Practice Questions"}
        </span>
      </nav>

      {/* =================================================================== */}
      {/* STEP 1: SUBJECT SELECTION                                           */}
      {/* =================================================================== */}
      {!selectedSubject ? (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategoryTab("")}
                className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                  !selectedCategoryTab
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
                }`}
              >
                All Subjects ({totalPublishedCount})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setSelectedCategoryTab(cat.value)}
                  className={`rounded-md border px-3.5 py-2 text-sm font-medium transition-colors ${
                    selectedCategoryTab === cat.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
                  }`}
                >
                  {cat.label} ({cat.questionCount})
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder="Find a subject..."
                aria-label="Search subjects"
                className="pl-9 pr-8"
              />
              {subjectSearch ? (
                <button
                  type="button"
                  onClick={() => setSubjectSearch("")}
                  aria-label="Clear subject search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-subtle-foreground hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>

          {filteredSubjects.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center">
              <p className="text-sm font-medium text-foreground">
                No matching subjects found.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSubjectSearch("");
                  setSelectedCategoryTab("");
                }}
              >
                Show All Subjects
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSubjects.map((subject) => {
                const hasQuestions = subject.questionCount > 0;
                return (
                  <Card
                    key={subject.id}
                    className={`flex flex-col justify-between transition-colors ${
                      hasQuestions ? "hover:border-primary/50" : "opacity-75"
                    }`}
                  >
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="neutral">
                          {formatCategoryLabel(subject.sectionCategory)}
                        </Badge>
                        <span className="font-mono text-xs text-subtle-foreground">
                          {subject.topicCount} topics
                        </span>
                      </div>
                      <CardTitle className="mt-2 text-base">
                        {subject.name}
                      </CardTitle>
                      <CardDescription>
                        {hasQuestions
                          ? `${subject.questionCount} published practice questions`
                          : "No published questions yet"}
                      </CardDescription>
                    </CardHeader>
                    <CardFooter className="bg-surface/60">
                      <Button
                        type="button"
                        variant={hasQuestions ? "primary" : "outline"}
                        size="sm"
                        className="w-full justify-between"
                        disabled={!hasQuestions}
                        onClick={() => goToTopicsStep(subject.id)}
                      >
                        <span>
                          {hasQuestions ? "Select Topics" : "Coming Soon"}
                        </span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </CardFooter>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {/* =================================================================== */}
      {/* STEP 2: TOPIC / CHAPTER SELECTION FOR CHOSEN SUBJECT                */}
      {/* =================================================================== */}
      {isStep2 && selectedSubject ? (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">
                  {formatCategoryLabel(selectedSubject.sectionCategory)}
                </Badge>
                <Badge variant="neutral">
                  {selectedSubject.questionCount} Questions
                </Badge>
              </div>
              <h2 className="text-xl font-bold text-foreground">
                {selectedSubject.name}: Choose a Topic or Chapter
              </h2>
              <p className="text-sm text-muted-foreground">
                Select a specific topic to practice targeted questions, or start
                with all topics in {selectedSubject.name}.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={goToSubjectsStep}
              className="self-start sm:self-auto"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Change Subject
            </Button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Featured card: Practice All Topics in Subject */}
            <Card className="flex flex-col justify-between border-primary/40 bg-surface/40">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="primary">Complete Subject</Badge>
                  <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                </div>
                <CardTitle className="mt-2 text-base">
                  All Topics in {selectedSubject.name}
                </CardTitle>
                <CardDescription>
                  Practice all {selectedSubject.questionCount} published
                  questions sequentially one by one.
                </CardDescription>
              </CardHeader>
              <CardFooter className="bg-surface/60">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  className="w-full justify-between"
                  disabled={selectedSubject.questionCount === 0}
                  onClick={() => startTopicPractice(selectedSubject.id, "all")}
                >
                  <span>Start Practice</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </CardFooter>
            </Card>

            {/* Individual Topic / Chapter Cards */}
            {subjectTopics.map((topic) => {
              const hasQuestions = topic.questionCount > 0;
              return (
                <Card
                  key={topic.id}
                  className={`flex flex-col justify-between transition-colors ${
                    hasQuestions ? "hover:border-primary/50" : "opacity-75"
                  }`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline">Topic / Chapter</Badge>
                      <span className="font-mono text-xs text-subtle-foreground">
                        {topic.questionCount} Qs
                      </span>
                    </div>
                    <CardTitle className="mt-2 text-base">
                      {topic.name}
                    </CardTitle>
                    <CardDescription>
                      {hasQuestions
                        ? `${topic.questionCount} published ${
                            topic.questionCount === 1 ? "question" : "questions"
                          } ready for practice`
                        : "No published questions in this topic yet"}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="bg-surface/60">
                    <Button
                      type="button"
                      variant={hasQuestions ? "outline" : "ghost"}
                      size="sm"
                      className="w-full justify-between"
                      disabled={!hasQuestions}
                      onClick={() =>
                        startTopicPractice(selectedSubject.id, topic.id)
                      }
                    >
                      <span>
                        {hasQuestions ? "Practice Topic" : "No Questions"}
                      </span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </CardFooter>
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* =================================================================== */}
      {/* STEP 3: ONE-BY-ONE QUESTION PRACTICE & REVIEW PLAYER                */}
      {/* =================================================================== */}
      {isStep3 && selectedSubject ? (
        <div className="space-y-5">
          {/* Player Header & Controls */}
          <div className="flex flex-col justify-between gap-4 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="primary">{selectedSubject.name}</Badge>
                <Badge variant="outline">
                  {selectedTopic?.name ?? "All Topics"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground sm:text-sm">
                {loadingQuestions ? (
                  "Loading questions..."
                ) : (
                  <>
                    One-by-one practice mode ·{" "}
                    <strong className="font-semibold text-foreground">
                      {questions.length}
                    </strong>{" "}
                    {questions.length === 1 ? "question" : "questions"} loaded
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="w-36">
                <label htmlFor="step3-difficulty" className="sr-only">
                  Filter by difficulty
                </label>
                <Select
                  id="step3-difficulty"
                  value={selectedDifficulty}
                  disabled={loadingQuestions}
                  onChange={(e) =>
                    startTopicPractice(
                      selectedSubject.id,
                      selectedTopicId,
                      e.target.value
                    )
                  }
                >
                  <option value="">All Levels</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </Select>
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => goToTopicsStep(selectedSubject.id)}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Topics
              </Button>
            </div>
          </div>

          {loadingQuestions ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border bg-surface p-12 text-center">
              <Loader2
                className="h-6 w-6 animate-spin text-primary"
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-foreground">
                Loading {selectedTopic?.name ?? selectedSubject.name}{" "}
                questions...
              </p>
            </div>
          ) : loadError ? (
            <div className="rounded-lg border border-red-300 bg-red-50/60 p-8 text-center dark:border-red-900 dark:bg-red-950/30">
              <p className="text-sm font-semibold text-red-800 dark:text-red-300">
                {loadError}
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    startTopicPractice(
                      selectedSubject.id,
                      selectedTopicId,
                      selectedDifficulty
                    )
                  }
                >
                  Retry
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => goToTopicsStep(selectedSubject.id)}
                >
                  Back to Topics
                </Button>
              </div>
            </div>
          ) : !currentQuestion ? (
            <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center sm:p-12">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background text-primary">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-foreground">
                No questions match this difficulty filter
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                Switch back to All Levels or choose another topic under{" "}
                {selectedSubject.name}.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                {selectedDifficulty ? (
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    onClick={() =>
                      startTopicPractice(selectedSubject.id, selectedTopicId, "")
                    }
                  >
                    Show All Levels
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => goToTopicsStep(selectedSubject.id)}
                >
                  Choose Another Topic
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid items-start gap-6 lg:grid-cols-12">
              {/* Single Active Question Card */}
              <div className="lg:col-span-8">
                {(() => {
                  const state = attemptState[currentQuestion.id];
                  const result = state?.result;
                  const optionValues: Record<OptionKey, string> = {
                    A: currentQuestion.optionA,
                    B: currentQuestion.optionB,
                    C: currentQuestion.optionC,
                    D: currentQuestion.optionD,
                  };

                  return (
                    <Card>
                      <CardHeader className="border-b border-border pb-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-primary">
                              Question {safeIndex + 1} of {questions.length}
                            </span>
                            {currentQuestion.topicName ? (
                              <Badge variant="outline">
                                {currentQuestion.topicName}
                              </Badge>
                            ) : null}
                            <Badge variant="neutral">
                              {currentQuestion.difficulty}
                            </Badge>
                          </div>

                          {result ? (
                            result.mode === "reveal" ? (
                              <Badge variant="primary">
                                Answer Key: {result.correctOption}
                              </Badge>
                            ) : result.isCorrect ? (
                              <span className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                                <CheckCircle2
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Correct
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300">
                                <XCircle
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                Incorrect (Key: {result.correctOption})
                              </span>
                            )
                          ) : null}
                        </div>
                      </CardHeader>

                      <CardContent className="space-y-5 pt-5">
                        <p className="whitespace-pre-line text-base leading-relaxed text-foreground">
                          {currentQuestion.questionText}
                        </p>

                        {currentQuestion.questionImageUrl ? (
                          <div className="overflow-hidden rounded-md border border-border bg-surface p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={currentQuestion.questionImageUrl}
                              alt={`Figure for question ${safeIndex + 1}`}
                              className="max-h-80 w-auto object-contain"
                            />
                          </div>
                        ) : null}

                        <fieldset
                          disabled={Boolean(result) || Boolean(state?.loading)}
                          className="space-y-3"
                        >
                          <legend className="sr-only">
                            Options for question {safeIndex + 1}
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
                                rowStyle =
                                  "border-border bg-surface/40 text-muted-foreground";
                              }
                            } else if (isSelected) {
                              rowStyle =
                                "border-primary bg-accent-soft/70 text-foreground";
                            }

                            return (
                              <label
                                key={key}
                                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 text-sm transition-colors ${rowStyle} ${
                                  result ? "cursor-default" : ""
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`practice-${currentQuestion.id}`}
                                  value={key}
                                  checked={isSelected}
                                  onChange={() =>
                                    handleSelectOption(currentQuestion.id, key)
                                  }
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
                                  handleVerifyQuestion(
                                    currentQuestion.id,
                                    "check"
                                  )
                                }
                              >
                                {state?.loading
                                  ? "Checking..."
                                  : "Check Answer"}
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={Boolean(state?.loading)}
                                onClick={() =>
                                  handleVerifyQuestion(
                                    currentQuestion.id,
                                    "reveal"
                                  )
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
                              onClick={() =>
                                handleResetQuestion(currentQuestion.id)
                              }
                            >
                              <RotateCcw
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              Try Again
                            </Button>
                          )}
                        </div>

                        {result ? (
                          <div className="space-y-2 rounded-md border border-border bg-surface p-4 text-sm">
                            <p className="text-xs font-semibold uppercase tracking-wider text-accent">
                              Explanation · Correct Option{" "}
                              {result.correctOption}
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

                      <CardFooter className="justify-between border-t border-border bg-surface/60">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={safeIndex <= 0}
                          onClick={() =>
                            setCurrentIndex((i) => Math.max(0, i - 1))
                          }
                        >
                          <ChevronLeft
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                          Previous
                        </Button>

                        <span className="font-mono text-xs text-subtle-foreground">
                          {safeIndex + 1} / {questions.length}
                        </span>

                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={safeIndex >= questions.length - 1}
                          onClick={() =>
                            setCurrentIndex((i) =>
                              Math.min(questions.length - 1, i + 1)
                            )
                          }
                        >
                          Next Question
                          <ChevronRight
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </Button>
                      </CardFooter>
                    </Card>
                  );
                })()}
              </div>

              {/* Right Sidebar: Session Summary + Question Number Palette */}
              <div className="space-y-4 lg:col-span-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Current Session</CardTitle>
                    <CardDescription className="text-xs">
                      Tracks answers checked in this topic set.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-3 gap-2 text-center">
                    <div className="rounded border border-border bg-surface p-2">
                      <p className="font-mono text-base font-bold text-foreground">
                        {sessionCheckedCount}
                      </p>
                      <p className="text-[11px] text-subtle-foreground">
                        Checked
                      </p>
                    </div>
                    <div className="rounded border border-border bg-surface p-2">
                      <p className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
                        {sessionCorrectCount}
                      </p>
                      <p className="text-[11px] text-subtle-foreground">
                        Correct
                      </p>
                    </div>
                    <div className="rounded border border-border bg-surface p-2">
                      <p className="font-mono text-base font-bold text-foreground">
                        {sessionAccuracy !== null
                          ? `${sessionAccuracy}%`
                          : "N/A"}
                      </p>
                      <p className="text-[11px] text-subtle-foreground">
                        Accuracy
                      </p>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm">Question Navigator</CardTitle>
                    <CardDescription className="text-xs">
                      Jump directly to any question ({questions.length} total).
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5">
                      {questions.map((q, idx) => {
                        const res = attemptState[q.id]?.result;
                        const isCurrent = idx === safeIndex;

                        let pillClass =
                          "border-border bg-background text-foreground hover:bg-surface";
                        if (res) {
                          if (res.mode === "reveal") {
                            pillClass =
                              "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200";
                          } else if (res.isCorrect) {
                            pillClass =
                              "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200";
                          } else {
                            pillClass =
                              "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200";
                          }
                        }

                        return (
                          <button
                            key={q.id}
                            type="button"
                            onClick={() => setCurrentIndex(idx)}
                            aria-label={`Go to question ${idx + 1}`}
                            aria-current={isCurrent ? "step" : undefined}
                            className={`h-9 rounded border font-mono text-xs font-semibold transition-colors ${pillClass} ${
                              isCurrent
                                ? "ring-2 ring-primary ring-offset-1 ring-offset-background"
                                : ""
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
