"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid,
  Loader2,
  X,
} from "lucide-react";
import type { AttemptWorkspacePayload, ClientExamQuestion } from "@/lib/exams/service";
import {
  deriveQuestionVisitStatus,
  formatCountdown,
  getRemainingMsFromDeadline,
  summarizePaletteStatuses,
  type AnswerOption,
} from "@/lib/exams/palette";
import type { QuestionVisitStatus } from "@/types/exam";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ThemePalettePopover,
  ThemeToggleButton,
} from "@/components/theme/theme-toggle";

interface CbtExamClientProps {
  workspace: AttemptWorkspacePayload;
}

const OPTION_KEYS: AnswerOption[] = ["A", "B", "C", "D"];

function getPaletteButtonClass(
  status: QuestionVisitStatus,
  isCurrent: boolean
): string {
  const ring = isCurrent ? "ring-2 ring-accent ring-offset-2" : "";

  switch (status) {
    case "answered":
      return `border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 dark:hover:bg-emerald-900/60 ${ring}`;
    case "marked_for_review":
      return `border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200 dark:hover:bg-blue-900/60 ${ring}`;
    case "answered_and_marked_for_review":
      return `border-primary bg-primary text-primary-foreground hover:bg-primary-hover ${ring}`;
    case "not_answered":
      return `border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60 ${ring}`;
    case "not_visited":
    default:
      return `border-border bg-background text-muted-foreground hover:bg-surface ${ring}`;
  }
}

export function CbtExamClient({ workspace }: CbtExamClientProps) {
  const router = useRouter();
  const [questions, setQuestions] = useState<ClientExamQuestion[]>(() =>
    workspace.questions.map((q, index) =>
      index === 0 && q.visitStatus === "not_visited"
        ? { ...q, visitStatus: "not_answered" }
        : q
    )
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const serverClockOffsetRef = useRef<number>(0);
  const autoSubmitTriggeredRef = useRef(false);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(
      0,
      Date.parse(workspace.expiresAt) - Date.parse(workspace.serverNowIso)
    )
  );

  const currentQuestion = questions[currentIndex];

  const paletteCounts = useMemo(
    () => summarizePaletteStatuses(questions.map((q) => q.visitStatus)),
    [questions]
  );

  const submitAttempt = useCallback(
    async (reason: "manual" | "auto_submitted") => {
      if (isSubmitting) return;
      setIsSubmitting(true);
      setErrorBanner(null);

      try {
        const response = await fetch(
          `/api/attempts/${workspace.attemptId}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason }),
          }
        );

        if (!response.ok) {
          const err = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          setErrorBanner(
            err.error ?? "Unable to submit examination. Please retry."
          );
          setIsSubmitting(false);
          return;
        }

        router.replace(`/results/${workspace.attemptId}`);
      } catch {
        setErrorBanner("Network error during submission. Please retry.");
        setIsSubmitting(false);
      }
    },
    [isSubmitting, router, workspace.attemptId]
  );

  // Server-anchored countdown timer
  useEffect(() => {
    serverClockOffsetRef.current =
      Date.parse(workspace.serverNowIso) - Date.now();

    const updateRemaining = () => {
      const nextRemaining = getRemainingMsFromDeadline(
        workspace.expiresAt,
        Date.now(),
        serverClockOffsetRef.current
      );
      setRemainingMs(nextRemaining);

      if (nextRemaining <= 0 && !autoSubmitTriggeredRef.current) {
        autoSubmitTriggeredRef.current = true;
        window.clearInterval(intervalId);
        void submitAttempt("auto_submitted");
      }
    };

    const intervalId = window.setInterval(updateRemaining, 500);
    const immediateId = window.setTimeout(updateRemaining, 0);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
    };
  }, [submitAttempt, workspace.expiresAt, workspace.serverNowIso]);

  // Warn only if a response save is actively in flight
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (saveState === "saving") {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveState]);

  const persistQuestionState = useCallback(
    async (
      question: ClientExamQuestion,
      nextSelected: AnswerOption | null,
      nextMarked: boolean
    ): Promise<boolean> => {
      const nextVisitStatus = deriveQuestionVisitStatus({
        visited: true,
        selectedOption: nextSelected,
        isMarkedForReview: nextMarked,
      });

      setQuestions((prev) =>
        prev.map((q) =>
          q.questionId === question.questionId
            ? {
                ...q,
                selectedOption: nextSelected,
                isMarkedForReview: nextMarked,
                visitStatus: nextVisitStatus,
              }
            : q
        )
      );

      setSaveState("saving");
      setErrorBanner(null);

      try {
        const response = await fetch(
          `/api/attempts/${workspace.attemptId}/responses`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              questionId: question.questionId,
              selectedOption: nextSelected,
              isMarkedForReview: nextMarked,
              visited: true,
            }),
          }
        );

        if (response.status === 409) {
          const payload = (await response.json().catch(() => ({}))) as {
            code?: string;
            error?: string;
          };
          if (
            payload.code === "ATTEMPT_EXPIRED" ||
            payload.code === "ATTEMPT_ALREADY_SUBMITTED"
          ) {
            router.replace(`/results/${workspace.attemptId}`);
            return false;
          }
        }

        if (!response.ok) {
          setSaveState("error");
          setErrorBanner(
            "Unable to save your response right now. Check your connection and retry."
          );
          return false;
        }

        setSaveState("saved");
        return true;
      } catch {
        setSaveState("error");
        setErrorBanner("Network error while saving answer. Please retry.");
        return false;
      }
    },
    [router, workspace.attemptId]
  );

  const navigateToQuestion = useCallback(
    (targetIndex: number) => {
      if (targetIndex < 0 || targetIndex >= questions.length) return;

      // Ensure leaving a visited question marks target as visited if still not_visited
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === targetIndex && q.visitStatus === "not_visited"
            ? { ...q, visitStatus: "not_answered" }
            : q
        )
      );
      setCurrentIndex(targetIndex);
      setMobilePaletteOpen(false);
    },
    [questions.length]
  );

  const handleSelectOption = (option: AnswerOption) => {
    if (!currentQuestion || isSubmitting) return;
    void persistQuestionState(
      currentQuestion,
      option,
      currentQuestion.isMarkedForReview
    );
  };

  const handleClearResponse = () => {
    if (!currentQuestion || isSubmitting) return;
    void persistQuestionState(currentQuestion, null, false);
  };

  const handleSaveAndNext = async () => {
    if (!currentQuestion || isSubmitting) return;
    await persistQuestionState(
      currentQuestion,
      currentQuestion.selectedOption,
      false
    );
    if (currentIndex < questions.length - 1) {
      navigateToQuestion(currentIndex + 1);
    }
  };

  const handleMarkForReviewAndNext = async () => {
    if (!currentQuestion || isSubmitting) return;
    await persistQuestionState(
      currentQuestion,
      currentQuestion.selectedOption,
      true
    );
    if (currentIndex < questions.length - 1) {
      navigateToQuestion(currentIndex + 1);
    }
  };

  const handlePrevious = async () => {
    if (!currentQuestion || currentIndex === 0 || isSubmitting) return;
    if (currentQuestion.visitStatus === "not_visited") {
      await persistQuestionState(
        currentQuestion,
        currentQuestion.selectedOption,
        currentQuestion.isMarkedForReview
      );
    }
    navigateToQuestion(currentIndex - 1);
  };

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <p className="text-sm text-muted-foreground">
          No questions found for this examination attempt.
        </p>
      </div>
    );
  }

  const optionTexts: Record<AnswerOption, string> = {
    A: currentQuestion.optionA,
    B: currentQuestion.optionB,
    C: currentQuestion.optionC,
    D: currentQuestion.optionD,
  };

  const timerToneClass =
    remainingMs <= 60_000
      ? "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
      : remainingMs <= 300_000
      ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
      : "border-border bg-surface text-foreground";

  const paletteContent = (
    <div className="space-y-5">
      <div>
        <h2 className="text-sm font-semibold text-foreground">
          Question Palette
        </h2>
        <p className="mt-0.5 text-xs text-subtle-foreground">
          Select any question number to jump directly.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center justify-between rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
          <span>Answered</span>
          <span className="font-mono font-bold">{paletteCounts.answered}</span>
        </div>
        <div className="flex items-center justify-between rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
          <span>Not Answered</span>
          <span className="font-mono font-bold">{paletteCounts.not_answered}</span>
        </div>
        <div className="flex items-center justify-between rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-blue-900 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
          <span>Marked</span>
          <span className="font-mono font-bold">
            {paletteCounts.marked_for_review}
          </span>
        </div>
        <div className="flex items-center justify-between rounded border border-primary/20 bg-primary px-2.5 py-1.5 text-primary-foreground">
          <span>Ans &amp; Marked</span>
          <span className="font-mono font-bold">
            {paletteCounts.answered_and_marked_for_review}
          </span>
        </div>
        <div className="col-span-2 flex items-center justify-between rounded border border-border bg-background px-2.5 py-1.5 text-muted-foreground">
          <span>Not Visited</span>
          <span className="font-mono font-bold">{paletteCounts.not_visited}</span>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, index) => (
          <button
            key={q.questionId}
            type="button"
            onClick={() => navigateToQuestion(index)}
            className={`flex h-10 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors ${getPaletteButtonClass(
              q.visitStatus,
              index === currentIndex
            )}`}
            aria-label={`Go to question ${q.order}`}
          >
            {q.order}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-surface/50">
      {/* Top CBT Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Badge variant="primary">{workspace.programCode}</Badge>
              <h1 className="truncate text-sm font-bold text-foreground sm:text-base">
                {workspace.examTitle}
              </h1>
            </div>
            <div className="mt-1 flex items-center gap-3 text-xs text-subtle-foreground">
              <span>
                Question {currentIndex + 1} of {questions.length}
              </span>
              {saveState === "saving" ? (
                <span className="inline-flex items-center gap-1 text-accent">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Saving...
                </span>
              ) : saveState === "saved" ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Saved
                </span>
              ) : saveState === "error" ? (
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  Save failed
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggleButton />
            <ThemePalettePopover />
            <div
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm font-bold ${timerToneClass}`}
              aria-live="polite"
              aria-label="Time remaining"
            >
              <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formatCountdown(remainingMs)}</span>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobilePaletteOpen(true)}
            >
              <Grid className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Palette</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setConfirmOpen(true)}
              disabled={isSubmitting}
            >
              Submit Test
            </Button>
          </div>
        </div>
      </header>

      {errorBanner ? (
        <div className="border-b border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{errorBanner}</span>
            </div>
            <button
              type="button"
              className="text-xs font-semibold underline"
              onClick={() =>
                void persistQuestionState(
                  currentQuestion,
                  currentQuestion.selectedOption,
                  currentQuestion.isMarkedForReview
                )
              }
            >
              Retry Save
            </button>
          </div>
        </div>
      ) : null}

      {/* Main CBT Workspace */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6">
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-6">
          <div className="rounded-lg border border-border bg-background p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-primary">
                  Q{currentQuestion.order}
                </span>
                {currentQuestion.sectionLabel ? (
                  <Badge variant="neutral">{currentQuestion.sectionLabel}</Badge>
                ) : null}
              </div>
              <span className="font-mono text-xs text-subtle-foreground">
                +{currentQuestion.positiveMarks} / -{currentQuestion.negativeMarks}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <p className="whitespace-pre-line text-base leading-relaxed text-foreground">
                {currentQuestion.questionText}
              </p>

              {currentQuestion.questionImageUrl ? (
                <div className="overflow-hidden rounded-md border border-border bg-surface p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={currentQuestion.questionImageUrl}
                    alt={`Illustration for question ${currentQuestion.order}`}
                    className="max-h-72 w-auto object-contain"
                  />
                </div>
              ) : null}
            </div>

            <fieldset className="mt-6 space-y-3">
              <legend className="sr-only">
                Options for question {currentQuestion.order}
              </legend>
              {OPTION_KEYS.map((optionKey) => {
                const isSelected = currentQuestion.selectedOption === optionKey;
                return (
                  <label
                    key={optionKey}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
                      isSelected
                        ? "border-primary bg-accent-soft/70 text-foreground"
                        : "border-border bg-background text-foreground hover:bg-surface"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQuestion.questionId}`}
                      value={optionKey}
                      checked={isSelected}
                      onChange={() => handleSelectOption(optionKey)}
                      className="mt-1 h-4 w-4 accent-primary"
                    />
                    <span className="font-mono text-sm font-bold text-primary">
                      {optionKey}.
                    </span>
                    <span className="text-sm leading-relaxed sm:text-base">
                      {optionTexts[optionKey]}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => void handlePrevious()}
                disabled={currentIndex === 0 || isSubmitting}
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={handleClearResponse}
                disabled={
                  isSubmitting ||
                  (currentQuestion.selectedOption === null &&
                    !currentQuestion.isMarkedForReview)
                }
              >
                Clear Response
              </Button>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => void handleMarkForReviewAndNext()}
                disabled={isSubmitting}
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                Mark for Review &amp; Next
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => void handleSaveAndNext()}
                disabled={isSubmitting}
              >
                Save &amp; Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>

        {/* Desktop Sidebar Palette */}
        <aside className="hidden w-80 shrink-0 lg:block">
          <div className="sticky top-24 rounded-lg border border-border bg-background p-5">
            {paletteContent}
          </div>
        </aside>
      </div>

      {/* Mobile Palette Drawer */}
      {mobilePaletteOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Question Palette"
        >
          <div className="h-full w-full max-w-xs overflow-y-auto bg-background p-5 shadow-lg">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <span className="text-sm font-bold text-foreground">
                Navigation Palette
              </span>
              <button
                type="button"
                onClick={() => setMobilePaletteOpen(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-surface"
                aria-label="Close palette"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {paletteContent}
          </div>
        </div>
      ) : null}

      {/* Submission Confirmation Modal */}
      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm examination submission"
        >
          <div className="w-full max-w-md rounded-lg border border-border bg-background p-6 shadow-lg">
            <h2 className="text-lg font-bold text-foreground">
              Submit Examination?
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Once submitted, answers cannot be modified and your attempt will be
              graded on the server.
            </p>

            <dl className="mt-4 grid grid-cols-2 gap-2 rounded-md border border-border bg-surface p-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Answered:</dt>
                <dd className="font-mono font-bold text-foreground">
                  {paletteCounts.answered}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Ans &amp; Marked:</dt>
                <dd className="font-mono font-bold text-foreground">
                  {paletteCounts.answered_and_marked_for_review}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Marked only:</dt>
                <dd className="font-mono font-bold text-foreground">
                  {paletteCounts.marked_for_review}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Unanswered:</dt>
                <dd className="font-mono font-bold text-foreground">
                  {paletteCounts.not_answered + paletteCounts.not_visited}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                disabled={isSubmitting}
              >
                Continue Test
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => void submitAttempt("manual")}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Submitting...
                  </>
                ) : (
                  "Confirm & Submit"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

