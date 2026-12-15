"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

function subscribeOnlineStatus(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

function getOnlineSnapshot(): boolean {
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function getServerOnlineSnapshot(): boolean {
  return true;
}
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Grid,
  Languages,
  Loader2,
  User,
  WifiOff,
  X,
} from "lucide-react";
import type {
  AttemptWorkspacePayload,
  ClientExamQuestion,
} from "@/lib/exams/service";
import {
  deriveQuestionVisitStatus,
  formatCountdown,
  getRemainingMsFromDeadline,
  summarizePaletteStatuses,
  type AnswerOption,
} from "@/lib/exams/palette";
import { buildExamSectionGroups } from "@/lib/exams/sections";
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

interface PendingSyncItem {
  questionId: string;
  selectedOption: AnswerOption | null;
  isMarkedForReview: boolean;
  visited: boolean;
  lastQuestionIndex: number;
  timeSpentSecondsDelta: number;
}

export function CbtExamClient({ workspace }: CbtExamClientProps) {
  const router = useRouter();
  const initialIndex = Math.min(
    Math.max(0, workspace.lastQuestionIndex),
    Math.max(0, workspace.questions.length - 1)
  );

  const [questions, setQuestions] = useState<ClientExamQuestion[]>(() =>
    workspace.questions.map((q, index) =>
      index === initialIndex && q.visitStatus === "not_visited"
        ? { ...q, visitStatus: "not_answered" }
        : q
    )
  );
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [language, setLanguage] = useState<"en" | "hi">("en");
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const [saveState, setSaveState] = useState<
    "idle" | "pending" | "saving" | "saved" | "error"
  >("idle");
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [mobilePaletteOpen, setMobilePaletteOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const serverClockOffsetRef = useRef<number>(0);
  const autoSubmitTriggeredRef = useRef(false);
  const allowExitRef = useRef(false);
  const questionEnteredAtRef = useRef<number | null>(null);
  const pendingQueueRef = useRef<Map<string, PendingSyncItem>>(new Map());
  const isFlushingRef = useRef(false);

  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(
      0,
      Date.parse(workspace.expiresAt) - Date.parse(workspace.serverNowIso)
    )
  );

  const hasAnyHindi = useMemo(
    () =>
      questions.some(
        (q) =>
          Boolean(q.questionTextHi) ||
          Boolean(q.optionAHi) ||
          Boolean(q.optionBHi)
      ),
    [questions]
  );

  const currentQuestion = questions[currentIndex];

  const paletteCounts = useMemo(
    () => summarizePaletteStatuses(questions.map((q) => q.visitStatus)),
    [questions]
  );

  const sectionGroups = useMemo(
    () =>
      buildExamSectionGroups(
        questions.map((q) => ({
          questionId: q.questionId,
          order: q.order,
          sectionLabel: q.sectionLabel,
          visitStatus: q.visitStatus,
        })),
        workspace.sectionConfigs
      ),
    [questions, workspace.sectionConfigs]
  );

  const activeSectionLabel =
    currentQuestion?.sectionLabel.trim() || sectionGroups[0]?.label || "";

  const consumeElapsedSeconds = useCallback((): number => {
    const now = Date.now();
    const enteredAt = questionEnteredAtRef.current;
    questionEnteredAtRef.current = now;
    if (enteredAt === null) {
      return 0;
    }
    const diffSec = Math.max(0, Math.round((now - enteredAt) / 1000));
    return Math.min(diffSec, 3600);
  }, []);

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

        allowExitRef.current = true;
        router.replace(`/results/${workspace.attemptId}`);
      } catch {
        setErrorBanner("Network error during submission. Please retry.");
        setIsSubmitting(false);
      }
    },
    [isSubmitting, router, workspace.attemptId]
  );

  const sendPayload = useCallback(
    async (item: PendingSyncItem): Promise<boolean> => {
      const response = await fetch(
        `/api/attempts/${workspace.attemptId}/responses`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item),
        }
      );

      if (response.status === 409) {
        const payload = (await response.json().catch(() => ({}))) as {
          code?: string;
        };
        if (
          payload.code === "ATTEMPT_EXPIRED" ||
          payload.code === "ATTEMPT_ALREADY_SUBMITTED"
        ) {
          allowExitRef.current = true;
          router.replace(`/results/${workspace.attemptId}`);
          return false;
        }
      }

      return response.ok;
    },
    [router, workspace.attemptId]
  );

  const flushPendingQueue = useCallback(async (): Promise<boolean> => {
    if (isFlushingRef.current || pendingQueueRef.current.size === 0) {
      return true;
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setSaveState("error");
      setErrorBanner(
        "You appear to be offline. Selections are saved locally and will sync automatically when reconnected."
      );
      return false;
    }

    isFlushingRef.current = true;
    setSaveState("saving");
    setErrorBanner(null);

    try {
      const entries = Array.from(pendingQueueRef.current.entries());
      for (const [qId, item] of entries) {
        const ok = await sendPayload(item);
        if (!ok) {
          setSaveState("error");
          setErrorBanner(
            "Unable to sync some responses right now. Check connection or tap Retry Sync."
          );
          return false;
        }
        pendingQueueRef.current.delete(qId);
      }
      setSaveState("saved");
      return true;
    } catch {
      setSaveState("error");
      setErrorBanner("Network error while saving answer. Queued locally for retry.");
      return false;
    } finally {
      isFlushingRef.current = false;
    }
  }, [sendPayload]);

  const queueAndOptionallyFlush = useCallback(
    async (
      question: ClientExamQuestion,
      nextSelected: AnswerOption | null,
      nextMarked: boolean,
      targetIndex: number,
      immediate: boolean
    ): Promise<boolean> => {
      const nextVisitStatus = deriveQuestionVisitStatus({
        visited: true,
        selectedOption: nextSelected,
        isMarkedForReview: nextMarked,
      });

      const delta = consumeElapsedSeconds();

      setQuestions((prev) =>
        prev.map((q) =>
          q.questionId === question.questionId
            ? {
                ...q,
                selectedOption: nextSelected,
                isMarkedForReview: nextMarked,
                visitStatus: nextVisitStatus,
                timeSpentSeconds: q.timeSpentSeconds + delta,
              }
            : q
        )
      );

      const prevQueued = pendingQueueRef.current.get(question.questionId);
      pendingQueueRef.current.set(question.questionId, {
        questionId: question.questionId,
        selectedOption: nextSelected,
        isMarkedForReview: nextMarked,
        visited: true,
        lastQuestionIndex: targetIndex,
        timeSpentSecondsDelta: (prevQueued?.timeSpentSecondsDelta ?? 0) + delta,
      });

      if (!immediate) {
        setSaveState("pending");
        return true;
      }

      return flushPendingQueue();
    },
    [consumeElapsedSeconds, flushPendingQueue]
  );

  // Server-anchored countdown timer + 30s server clock resync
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

    const resyncClock = async () => {
      try {
        const res = await fetch(`/api/attempts/${workspace.attemptId}/sync`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          status?: string;
          serverNowIso?: string;
        };
        if (data.status && data.status !== "in_progress") {
          allowExitRef.current = true;
          router.replace(`/results/${workspace.attemptId}`);
          return;
        }
        if (data.serverNowIso) {
          serverClockOffsetRef.current =
            Date.parse(data.serverNowIso) - Date.now();
          updateRemaining();
        }
      } catch {
        // Ignore transient offline sync poll failures
      }
    };

    const intervalId = window.setInterval(updateRemaining, 500);
    const immediateId = window.setTimeout(updateRemaining, 0);
    const resyncId = window.setInterval(() => {
      void resyncClock();
    }, 30_000);

    return () => {
      window.clearTimeout(immediateId);
      window.clearInterval(intervalId);
      window.clearInterval(resyncId);
    };
  }, [router, submitAttempt, workspace.attemptId, workspace.expiresAt, workspace.serverNowIso]);

  // Periodic 12-second sync for local radio selections + online/offline recovery
  useEffect(() => {
    if (questionEnteredAtRef.current === null) {
      questionEnteredAtRef.current = Date.now();
    }

    const syncTimer = window.setInterval(() => {
      if (pendingQueueRef.current.size > 0) {
        void flushPendingQueue();
      }
    }, 12_000);

    const handleOnline = () => {
      if (pendingQueueRef.current.size > 0) {
        void flushPendingQueue();
      }
    };

    window.addEventListener("online", handleOnline);

    return () => {
      window.clearInterval(syncTimer);
      window.removeEventListener("online", handleOnline);
    };
  }, [flushPendingQueue]);

  // Warn before closing or refreshing while attempt is active
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!allowExitRef.current && !isSubmitting) {
        event.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isSubmitting]);

  const navigateToQuestion = useCallback(
    async (targetIndex: number) => {
      if (targetIndex < 0 || targetIndex >= questions.length) return;
      if (currentQuestion && targetIndex !== currentIndex) {
        // Persist current question's elapsed time & any pending local selection on navigation
        await queueAndOptionallyFlush(
          currentQuestion,
          currentQuestion.selectedOption,
          currentQuestion.isMarkedForReview,
          targetIndex,
          true
        );
      }

      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === targetIndex && q.visitStatus === "not_visited"
            ? { ...q, visitStatus: "not_answered" }
            : q
        )
      );
      questionEnteredAtRef.current = Date.now();
      setCurrentIndex(targetIndex);
      setMobilePaletteOpen(false);
    },
    [currentIndex, currentQuestion, questions.length, queueAndOptionallyFlush]
  );

  const handleSelectOption = (option: AnswerOption) => {
    if (!currentQuestion || isSubmitting) return;
    // Save locally immediately; periodic 12s sync or Save/Mark/Next flushes to server
    void queueAndOptionallyFlush(
      currentQuestion,
      option,
      currentQuestion.isMarkedForReview,
      currentIndex,
      false
    );
  };

  const handleClearResponse = useCallback(() => {
    if (!currentQuestion || isSubmitting) return;
    void queueAndOptionallyFlush(
      currentQuestion,
      null,
      false,
      currentIndex,
      true
    );
  }, [currentIndex, currentQuestion, isSubmitting, queueAndOptionallyFlush]);

  const handleSaveAndNext = useCallback(async () => {
    if (!currentQuestion || isSubmitting) return;
    const nextIdx =
      currentIndex < questions.length - 1 ? currentIndex + 1 : currentIndex;
    await queueAndOptionallyFlush(
      currentQuestion,
      currentQuestion.selectedOption,
      false,
      nextIdx,
      true
    );
    if (nextIdx !== currentIndex) {
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === nextIdx && q.visitStatus === "not_visited"
            ? { ...q, visitStatus: "not_answered" }
            : q
        )
      );
      questionEnteredAtRef.current = Date.now();
      setCurrentIndex(nextIdx);
      setMobilePaletteOpen(false);
    }
  }, [
    currentIndex,
    currentQuestion,
    isSubmitting,
    questions.length,
    queueAndOptionallyFlush,
  ]);

  const handleMarkForReviewAndNext = useCallback(async () => {
    if (!currentQuestion || isSubmitting) return;
    const nextIdx =
      currentIndex < questions.length - 1 ? currentIndex + 1 : currentIndex;
    await queueAndOptionallyFlush(
      currentQuestion,
      currentQuestion.selectedOption,
      true,
      nextIdx,
      true
    );
    if (nextIdx !== currentIndex) {
      setQuestions((prev) =>
        prev.map((q, idx) =>
          idx === nextIdx && q.visitStatus === "not_visited"
            ? { ...q, visitStatus: "not_answered" }
            : q
        )
      );
      questionEnteredAtRef.current = Date.now();
      setCurrentIndex(nextIdx);
      setMobilePaletteOpen(false);
    }
  }, [
    currentIndex,
    currentQuestion,
    isSubmitting,
    questions.length,
    queueAndOptionallyFlush,
  ]);

  const handlePrevious = useCallback(async () => {
    if (!currentQuestion || currentIndex === 0 || isSubmitting) return;
    await navigateToQuestion(currentIndex - 1);
  }, [currentIndex, currentQuestion, isSubmitting, navigateToQuestion]);

  // Desktop keyboard shortcuts: N (Save & Next), M (Mark for Review), C (Clear)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (confirmOpen || isSubmitting || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === "n") {
        event.preventDefault();
        void handleSaveAndNext();
      } else if (key === "m") {
        event.preventDefault();
        void handleMarkForReviewAndNext();
      } else if (key === "c") {
        event.preventDefault();
        handleClearResponse();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    confirmOpen,
    handleClearResponse,
    handleMarkForReviewAndNext,
    handleSaveAndNext,
    isSubmitting,
  ]);

  if (!currentQuestion) {
    return (
      <div className="mx-auto max-w-2xl p-6">
        <p className="text-sm text-muted-foreground">
          No questions found for this examination attempt.
        </p>
      </div>
    );
  }

  const useHindiForCurrent =
    language === "hi" && Boolean(currentQuestion.questionTextHi);

  const displayedStem = useHindiForCurrent
    ? currentQuestion.questionTextHi ?? currentQuestion.questionText
    : currentQuestion.questionText;

  const optionTexts: Record<AnswerOption, string> = {
    A:
      useHindiForCurrent && currentQuestion.optionAHi
        ? currentQuestion.optionAHi
        : currentQuestion.optionA,
    B:
      useHindiForCurrent && currentQuestion.optionBHi
        ? currentQuestion.optionBHi
        : currentQuestion.optionB,
    C:
      useHindiForCurrent && currentQuestion.optionCHi
        ? currentQuestion.optionCHi
        : currentQuestion.optionC,
    D:
      useHindiForCurrent && currentQuestion.optionDHi
        ? currentQuestion.optionDHi
        : currentQuestion.optionD,
  };

  const timerToneClass =
    remainingMs <= 60_000
      ? "border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
      : remainingMs <= 300_000
      ? "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
      : "border-border bg-surface text-foreground";

  const paletteContent = (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs">
        <User className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0">
          <p className="text-[11px] text-subtle-foreground">Candidate</p>
          <p className="truncate font-semibold text-foreground">
            {workspace.candidateName}
          </p>
        </div>
      </div>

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
          <span className="font-mono font-bold">
            {paletteCounts.not_answered}
          </span>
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
            onClick={() => void navigateToQuestion(index)}
            className={`flex min-h-11 items-center justify-center rounded-md border font-mono text-xs font-semibold transition-colors ${getPaletteButtonClass(
              q.visitStatus,
              index === currentIndex
            )}`}
            aria-label={`Go to question ${q.order}`}
          >
            {q.order}
          </button>
        ))}
      </div>

      <p className="hidden text-[11px] text-subtle-foreground lg:block">
        Shortcuts: <kbd className="rounded border px-1 font-mono">N</kbd> Save
        &amp; Next · <kbd className="rounded border px-1 font-mono">M</kbd>{" "}
        Mark · <kbd className="rounded border px-1 font-mono">C</kbd> Clear
      </p>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-surface/50">
      {/* Top NTA CBT Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Badge variant="primary">{workspace.programCode}</Badge>
              <h1 className="truncate text-sm font-bold text-foreground sm:text-base">
                {workspace.examTitle}
              </h1>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-subtle-foreground">
              <span className="font-medium text-foreground">
                {workspace.candidateName}
              </span>
              <span>
                Q{currentIndex + 1} / {questions.length}
              </span>
              {!isOnline ? (
                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Offline (local save)
                </span>
              ) : saveState === "saving" ? (
                <span className="inline-flex items-center gap-1 text-accent">
                  <Loader2
                    className="h-3 w-3 animate-spin"
                    aria-hidden="true"
                  />
                  Saving...
                </span>
              ) : saveState === "pending" ? (
                <span className="text-muted-foreground">Auto-sync queued</span>
              ) : saveState === "saved" ? (
                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  Synced
                </span>
              ) : saveState === "error" ? (
                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                  <AlertCircle className="h-3 w-3" aria-hidden="true" />
                  Sync pending
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {hasAnyHindi ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11"
                onClick={() =>
                  setLanguage((prev) => (prev === "en" ? "hi" : "en"))
                }
                aria-label="Toggle question language"
              >
                <Languages className="h-4 w-4" aria-hidden="true" />
                <span>{language === "en" ? "EN" : "हिन्दी"}</span>
              </Button>
            ) : null}

            <ThemeToggleButton />
            <ThemePalettePopover />

            <div
              className={`flex min-h-11 items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm font-bold ${timerToneClass}`}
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
              className="min-h-11 lg:hidden"
              onClick={() => setMobilePaletteOpen(true)}
            >
              <Grid className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Palette</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-11"
              onClick={() => {
                void flushPendingQueue();
                setConfirmOpen(true);
              }}
              disabled={isSubmitting}
            >
              Submit
            </Button>
          </div>
        </div>

        {/* Section Tabs Bar */}
        {sectionGroups.length > 0 ? (
          <div className="border-t border-border bg-surface/60">
            <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              {sectionGroups.map((section) => {
                const isActive = section.label === activeSectionLabel;
                return (
                  <button
                    key={section.label}
                    type="button"
                    onClick={() => void navigateToQuestion(section.startIndex)}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      isActive
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-surface hover:text-foreground"
                    }`}
                  >
                    <span>{section.label}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[11px] ${
                        isActive
                          ? "bg-primary-foreground/20 text-primary-foreground"
                          : "bg-surface text-foreground"
                      }`}
                    >
                      {section.answeredCount}/{section.questionCount}
                    </span>
                    {section.durationMinutes ? (
                      <span className="font-mono text-[10px] opacity-80">
                        {section.durationMinutes}m
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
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
              className="min-h-11 px-2 text-xs font-semibold underline"
              onClick={() => void flushPendingQueue()}
            >
              Retry Sync
            </button>
          </div>
        </div>
      ) : null}

      {/* Main CBT Workspace */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-6 sm:px-6">
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-6">
          <div className="rounded-lg border border-border bg-background p-5 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-primary">
                  Question No. {currentQuestion.order}
                </span>
                {currentQuestion.sectionLabel ? (
                  <Badge variant="neutral">{currentQuestion.sectionLabel}</Badge>
                ) : null}
                {language === "hi" && !currentQuestion.questionTextHi ? (
                  <Badge variant="outline">English only</Badge>
                ) : null}
              </div>
              <span className="font-mono text-xs text-subtle-foreground">
                +{currentQuestion.positiveMarks} / -{currentQuestion.negativeMarks}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <p className="whitespace-pre-line text-base leading-relaxed text-foreground">
                {displayedStem}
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
                    className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors ${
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

          {/* NTA Bottom Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background p-4">
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="md"
                className="min-h-11"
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
                className="min-h-11"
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
                className="min-h-11"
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
                className="min-h-11"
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
          <div className="sticky top-32 rounded-lg border border-border bg-background p-5">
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
                className="flex min-h-11 min-w-11 items-center justify-center rounded-md text-muted-foreground hover:bg-surface"
                aria-label="Close palette"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {paletteContent}
          </div>
        </div>
      ) : null}

      {/* Submission Confirmation Summary Modal */}
      {confirmOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm examination submission"
        >
          <div className="w-full max-w-xl rounded-lg border border-border bg-background p-6 shadow-lg">
            <h2 className="text-lg font-bold text-foreground">
              Confirm Final Submission
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Submitting is final. Review your section-wise response summary
              before grading on the server.
            </p>

            <div className="mt-4 overflow-x-auto rounded-md border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface text-subtle-foreground">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Section</th>
                    <th className="px-2 py-2 text-right font-semibold">Ans</th>
                    <th className="px-2 py-2 text-right font-semibold">
                      Not Ans
                    </th>
                    <th className="px-2 py-2 text-right font-semibold">
                      Marked
                    </th>
                    <th className="px-2 py-2 text-right font-semibold">
                      Not Visited
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sectionGroups.map((s) => (
                    <tr key={s.label}>
                      <td className="px-3 py-2 font-medium text-foreground">
                        {s.label}
                      </td>
                      <td className="px-2 py-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        {s.answeredCount}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">
                        {s.notAnsweredCount}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-blue-700 dark:text-blue-400">
                        {s.markedCount}
                      </td>
                      <td className="px-2 py-2 text-right font-mono text-subtle-foreground">
                        {s.notVisitedCount}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-surface/80 font-semibold">
                    <td className="px-3 py-2 text-foreground">Total</td>
                    <td className="px-2 py-2 text-right font-mono">
                      {paletteCounts.answered +
                        paletteCounts.answered_and_marked_for_review}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">
                      {paletteCounts.not_answered}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">
                      {paletteCounts.marked_for_review +
                        paletteCounts.answered_and_marked_for_review}
                    </td>
                    <td className="px-2 py-2 text-right font-mono">
                      {paletteCounts.not_visited}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => setConfirmOpen(false)}
                disabled={isSubmitting}
              >
                Continue Test
              </Button>
              <Button
                type="button"
                variant="primary"
                className="min-h-11"
                onClick={() => void submitAttempt("manual")}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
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
