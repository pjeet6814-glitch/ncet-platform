"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  HelpCircle,
  Languages,
  List,
  RotateCcw,
  Save,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import { formatDurationCompact } from "@/lib/exams/analytics";
import type { ResultQuestionBreakdown } from "@/lib/exams/service";
import type { AnswerOption } from "@/types/exam";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type FilterMode =
  | "all"
  | "correct"
  | "incorrect"
  | "unanswered"
  | "marked"
  | "bookmarked";

type ReportReason =
  | "wrong_answer_key"
  | "wrong_question"
  | "unclear"
  | "typo"
  | "other";

const REASON_LABELS: Record<ReportReason, string> = {
  wrong_answer_key: "Wrong answer key",
  wrong_question: "Wrong / defective question",
  unclear: "Unclear wording or diagram",
  typo: "Typo / formatting error",
  other: "Other issue",
};

interface ResultsBreakdownClientProps {
  attemptId: string;
  examTitle: string;
  questions: ResultQuestionBreakdown[];
  initialBookmarks: Record<string, string>;
  hasIncorrect: boolean;
}

export function ResultsBreakdownClient({
  attemptId,
  examTitle,
  questions,
  initialBookmarks,
  hasIncorrect,
}: ResultsBreakdownClientProps) {
  const router = useRouter();

  const [filter, setFilter] = useState<FilterMode>("all");
  const [viewMode, setViewMode] = useState<"step" | "list">("step");
  const [stepIndex, setStepIndex] = useState(0);
  const [language, setLanguage] = useState<"en" | "hi">("en");

  // Bookmark state keyed by questionId -> personal note string
  const [bookmarks, setBookmarks] =
    useState<Record<string, string>>(initialBookmarks);
  const [noteDrafts, setNoteDrafts] =
    useState<Record<string, string>>(initialBookmarks);
  const [bookmarkBusyId, setBookmarkBusyId] = useState<string | null>(null);
  const [bookmarkMessage, setBookmarkMessage] = useState<{
    questionId: string;
    text: string;
    isError?: boolean;
  } | null>(null);

  // Report modal state
  const [reportingQuestion, setReportingQuestion] =
    useState<ResultQuestionBreakdown | null>(null);
  const [reportReason, setReportReason] =
    useState<ReportReason>("wrong_answer_key");
  const [reportDetails, setReportDetails] = useState("");
  const [isReporting, setIsReporting] = useState(false);
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);
  const [reportedQuestionIds, setReportedQuestionIds] = useState<Set<string>>(
    () => new Set()
  );

  // Retry incorrect state
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);

  const hasHindiContent = useMemo(
    () =>
      questions.some(
        (q) =>
          Boolean(q.questionTextHi) ||
          Boolean(q.optionAHi) ||
          Boolean(q.optionBHi)
      ),
    [questions]
  );

  const counts = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;
    let marked = 0;
    let bookmarked = 0;
    for (const q of questions) {
      if (q.selectedOption === null) unanswered += 1;
      else if (q.isCorrect) correct += 1;
      else incorrect += 1;
      if (q.isMarkedForReview) marked += 1;
      if (bookmarks[q.questionId] !== undefined) bookmarked += 1;
    }
    return {
      all: questions.length,
      correct,
      incorrect,
      unanswered,
      marked,
      bookmarked,
    };
  }, [questions, bookmarks]);

  const filtered = useMemo(() => {
    return questions.filter((q) => {
      if (filter === "correct") return q.isCorrect === true;
      if (filter === "incorrect")
        return q.selectedOption !== null && q.isCorrect === false;
      if (filter === "unanswered") return q.selectedOption === null;
      if (filter === "marked") return q.isMarkedForReview;
      if (filter === "bookmarked") return bookmarks[q.questionId] !== undefined;
      return true;
    });
  }, [questions, filter, bookmarks]);

  const clampedIndex = Math.min(
    stepIndex,
    Math.max(0, filtered.length - 1)
  );
  const activeStepQuestion = filtered[clampedIndex] ?? null;

  function handleFilterChange(nextFilter: FilterMode) {
    setFilter(nextFilter);
    setStepIndex(0);
  }

  async function handleToggleBookmark(questionId: string) {
    setBookmarkBusyId(questionId);
    setBookmarkMessage(null);
    const isCurrentlyBookmarked = bookmarks[questionId] !== undefined;

    try {
      if (isCurrentlyBookmarked) {
        const res = await fetch(
          `/api/bookmarks?questionId=${encodeURIComponent(questionId)}`,
          { method: "DELETE" }
        );
        if (!res.ok) {
          throw new Error("Unable to remove bookmark.");
        }
        setBookmarks((prev) => {
          const next = { ...prev };
          delete next[questionId];
          return next;
        });
        setBookmarkMessage({
          questionId,
          text: "Bookmark removed.",
        });
      } else {
        const note = noteDrafts[questionId] ?? "";
        const res = await fetch("/api/bookmarks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId, note }),
        });
        if (!res.ok) {
          throw new Error("Unable to save bookmark.");
        }
        setBookmarks((prev) => ({ ...prev, [questionId]: note }));
        setBookmarkMessage({
          questionId,
          text: "Bookmarked to your personal collection.",
        });
      }
    } catch (err) {
      setBookmarkMessage({
        questionId,
        text: err instanceof Error ? err.message : "Bookmark action failed.",
        isError: true,
      });
    } finally {
      setBookmarkBusyId(null);
    }
  }

  async function handleSaveBookmarkNote(questionId: string) {
    setBookmarkBusyId(questionId);
    setBookmarkMessage(null);
    const note = noteDrafts[questionId] ?? "";
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, note }),
      });
      if (!res.ok) {
        throw new Error("Unable to save note.");
      }
      setBookmarks((prev) => ({ ...prev, [questionId]: note }));
      setBookmarkMessage({
        questionId,
        text: "Note saved.",
      });
    } catch (err) {
      setBookmarkMessage({
        questionId,
        text: err instanceof Error ? err.message : "Could not save note.",
        isError: true,
      });
    } finally {
      setBookmarkBusyId(null);
    }
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportingQuestion) return;

    setIsReporting(true);
    setReportFeedback(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: reportingQuestion.questionId,
          attemptId,
          reason: reportReason,
          details: reportDetails,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error ?? "Unable to submit report.");
      }
      setReportedQuestionIds((prev) => {
        const next = new Set(prev);
        next.add(reportingQuestion.questionId);
        return next;
      });
      setReportingQuestion(null);
      setReportDetails("");
      setReportFeedback(
        "Report submitted. An administrator will review this question."
      );
    } catch (err) {
      setReportFeedback(
        err instanceof Error ? err.message : "Failed to submit report."
      );
    } finally {
      setIsReporting(false);
    }
  }

  async function handleRetryIncorrect() {
    setIsRetrying(true);
    setRetryError(null);
    try {
      const res = await fetch(
        `/api/attempts/${attemptId}/retry-incorrect`,
        { method: "POST" }
      );
      const data = (await res.json()) as {
        attemptId?: string;
        error?: string;
      };
      if (!res.ok || !data.attemptId) {
        throw new Error(data.error ?? "Unable to create retry set.");
      }
      router.push(`/exam/${data.attemptId}`);
    } catch (err) {
      setRetryError(
        err instanceof Error ? err.message : "Failed to launch retry set."
      );
      setIsRetrying(false);
    }
  }

  function renderQuestionCard(q: ResultQuestionBreakdown) {
    const isUnanswered = q.selectedOption === null;
    const isCorrect = q.isCorrect === true;
    const isBookmarked = bookmarks[q.questionId] !== undefined;
    const showHi = language === "hi" && Boolean(q.questionTextHi);

    const options: { key: AnswerOption; text: string }[] = [
      {
        key: "A",
        text:
          language === "hi" && q.optionAHi ? q.optionAHi : q.optionA,
      },
      {
        key: "B",
        text:
          language === "hi" && q.optionBHi ? q.optionBHi : q.optionB,
      },
      {
        key: "C",
        text:
          language === "hi" && q.optionCHi ? q.optionCHi : q.optionC,
      },
      {
        key: "D",
        text:
          language === "hi" && q.optionDHi ? q.optionDHi : q.optionD,
      },
    ];

    return (
      <Card key={q.questionId}>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-semibold text-foreground">
                Q.{q.order}
              </span>
              <Badge variant="outline">{q.sectionLabel}</Badge>
              {q.topicName ? (
                <Badge variant="neutral">{q.topicName}</Badge>
              ) : null}
              <Badge variant="outline" className="capitalize">
                {q.difficulty}
              </Badge>
              {q.isMarkedForReview ? (
                <Badge variant="neutral" className="text-primary">
                  Marked for Review
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary/40 px-2.5 py-1 font-mono text-xs text-muted-foreground">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {formatDurationCompact(q.timeSpentSeconds)}
              </span>

              {isUnanswered ? (
                <Badge variant="neutral" className="gap-1">
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Unattempted (0)
                </Badge>
              ) : isCorrect ? (
                <Badge
                  variant="outline"
                  className="gap-1 border-accent/40 bg-accent/10 text-accent"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Correct (+{q.marksAwarded})
                </Badge>
              ) : (
                <Badge
                  variant="outline"
                  className="gap-1 border-destructive/40 bg-destructive/10 text-destructive"
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Incorrect ({q.marksAwarded})
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          <div className="space-y-3">
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base">
              {showHi ? q.questionTextHi : q.questionText}
            </p>
            {q.questionImageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={q.questionImageUrl}
                alt={`Diagram for Question ${q.order}`}
                className="max-h-72 rounded-md border border-border object-contain"
              />
            ) : null}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {options.map((opt) => {
              const isSelected = q.selectedOption === opt.key;
              const isAnswer = q.correctOption === opt.key;
              return (
                <div
                  key={opt.key}
                  className={cn(
                    "flex min-h-11 items-start gap-2.5 rounded-md border px-3 py-2.5 text-sm",
                    isAnswer
                      ? "border-accent bg-accent/10 text-foreground"
                      : isSelected && !isAnswer
                        ? "border-destructive bg-destructive/10 text-foreground"
                        : "border-border bg-card text-muted-foreground"
                  )}
                >
                  <span className="font-mono font-semibold text-foreground">
                    {opt.key}.
                  </span>
                  <span className="flex-1 whitespace-pre-line">{opt.text}</span>
                  {isAnswer ? (
                    <span className="text-xs font-semibold text-accent">
                      Correct
                    </span>
                  ) : isSelected ? (
                    <span className="text-xs font-semibold text-destructive">
                      Your choice
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>

          <div className="rounded-md border border-border bg-secondary/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            <span className="font-semibold text-foreground">
              Detailed Explanation:{" "}
            </span>
            {q.explanation?.trim()
              ? q.explanation
              : "No written explanation added for this question yet."}
          </div>

          {/* Bookmark with optional personal note + Report actions */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={isBookmarked ? "primary" : "outline"}
                  className="min-h-11"
                  disabled={bookmarkBusyId === q.questionId}
                  onClick={() => void handleToggleBookmark(q.questionId)}
                >
                  <Bookmark
                    className={cn(
                      "h-4 w-4",
                      isBookmarked ? "fill-current" : ""
                    )}
                    aria-hidden="true"
                  />
                  {isBookmarked ? "Bookmarked" : "Bookmark Question"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    setReportingQuestion(q);
                    setReportReason("wrong_answer_key");
                    setReportDetails("");
                    setReportFeedback(null);
                  }}
                >
                  <Flag className="h-4 w-4" aria-hidden="true" />
                  {reportedQuestionIds.has(q.questionId)
                    ? "Reported"
                    : "Report Question"}
                </Button>
              </div>

              {bookmarkMessage?.questionId === q.questionId ? (
                <p
                  className={cn(
                    "text-xs font-medium",
                    bookmarkMessage.isError
                      ? "text-destructive"
                      : "text-accent"
                  )}
                >
                  {bookmarkMessage.text}
                </p>
              ) : null}
            </div>

            {isBookmarked ? (
              <div className="flex flex-col gap-2 rounded-md border border-border bg-card p-3 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor={`note-${q.questionId}`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Personal Revision Note (optional)
                  </label>
                  <textarea
                    id={`note-${q.questionId}`}
                    rows={2}
                    value={noteDrafts[q.questionId] ?? ""}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({
                        ...prev,
                        [q.questionId]: e.target.value,
                      }))
                    }
                    placeholder="Write a key formula, trick, or reason for mistake..."
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="min-h-11 shrink-0"
                  disabled={bookmarkBusyId === q.questionId}
                  onClick={() => void handleSaveBookmarkNote(q.questionId)}
                >
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Save Note
                </Button>
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Controls + Filter Tabs */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <CardTitle>Solution Review Mode</CardTitle>
              <CardDescription>
                Step through explanations, bookmark tough items with personal
                notes, report errors, or retry incorrect questions.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasHindiContent ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  onClick={() =>
                    setLanguage((prev) => (prev === "en" ? "hi" : "en"))
                  }
                >
                  <Languages className="h-4 w-4" aria-hidden="true" />
                  {language === "en" ? "View Hindi" : "View English"}
                </Button>
              ) : null}

              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11"
                onClick={() =>
                  setViewMode((prev) => (prev === "step" ? "list" : "step"))
                }
              >
                {viewMode === "step" ? (
                  <>
                    <List className="h-4 w-4" aria-hidden="true" />
                    Show All as List
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Step-by-Step View
                  </>
                )}
              </Button>

              {hasIncorrect ? (
                <Button
                  type="button"
                  size="sm"
                  variant="primary"
                  className="min-h-11"
                  disabled={isRetrying}
                  onClick={() => void handleRetryIncorrect()}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  {isRetrying
                    ? "Preparing Retry..."
                    : "Retry Incorrect Questions"}
                </Button>
              ) : null}
            </div>
          </div>

          {retryError ? (
            <p className="mt-2 text-xs font-medium text-destructive">
              {retryError}
            </p>
          ) : null}

          {reportFeedback && !reportingQuestion ? (
            <p className="mt-2 text-xs font-medium text-accent">
              {reportFeedback}
            </p>
          ) : null}
        </CardHeader>

        <CardContent className="pt-0">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: `All (${counts.all})` },
                { id: "correct", label: `Correct (${counts.correct})` },
                { id: "incorrect", label: `Incorrect (${counts.incorrect})` },
                {
                  id: "unanswered",
                  label: `Unattempted (${counts.unanswered})`,
                },
                {
                  id: "marked",
                  label: `Marked for Review (${counts.marked})`,
                },
                {
                  id: "bookmarked",
                  label: `Bookmarked (${counts.bookmarked})`,
                },
              ] satisfies { id: FilterMode; label: string }[]
            ).map((tab) => (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                className="min-h-11"
                variant={filter === tab.id ? "primary" : "outline"}
                onClick={() => handleFilterChange(tab.id)}
              >
                {tab.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Questions Body */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No questions match the selected filter ({filter}) in {examTitle}.
          </CardContent>
        </Card>
      ) : viewMode === "step" && activeStepQuestion ? (
        <div className="space-y-4">
          {/* Palette Strip & Stepper Controls */}
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={clampedIndex <= 0}
                  onClick={() => setStepIndex(Math.max(0, clampedIndex - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <span className="px-2 font-mono text-xs font-semibold text-foreground sm:text-sm">
                  {clampedIndex + 1} / {filtered.length}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={clampedIndex >= filtered.length - 1}
                  onClick={() =>
                    setStepIndex(
                      Math.min(filtered.length - 1, clampedIndex + 1)
                    )
                  }
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {filtered.map((item, idx) => {
                  const isActive = idx === clampedIndex;
                  const tone =
                    item.selectedOption === null
                      ? "border-border bg-secondary/40 text-muted-foreground"
                      : item.isCorrect
                        ? "border-accent/50 bg-accent/15 text-accent"
                        : "border-destructive/50 bg-destructive/15 text-destructive";

                  return (
                    <button
                      key={item.questionId}
                      type="button"
                      onClick={() => setStepIndex(idx)}
                      className={cn(
                        "flex min-h-11 min-w-11 items-center justify-center rounded-md border px-2 font-mono text-xs font-semibold transition-colors",
                        tone,
                        isActive ? "ring-2 ring-primary ring-offset-1" : ""
                      )}
                      aria-label={`Jump to question ${item.order}`}
                    >
                      {item.order}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {renderQuestionCard(activeStepQuestion)}
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((q) => renderQuestionCard(q))}
        </div>
      )}

      {/* Report Question Modal */}
      {reportingQuestion ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
        >
          <Card className="w-full max-w-lg border-border bg-card shadow-lg">
            <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border">
              <div>
                <CardTitle id="report-modal-title">
                  Report Question Q.{reportingQuestion.order}
                </CardTitle>
                <CardDescription>
                  Flag incorrect keys, ambiguous phrasing, or formatting issues.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-11 min-w-11"
                onClick={() => setReportingQuestion(null)}
                aria-label="Close report modal"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </CardHeader>
            <CardContent className="pt-5">
              <form onSubmit={(e) => void handleSubmitReport(e)} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="report-reason"
                    className="block text-sm font-medium text-foreground"
                  >
                    Reason
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) =>
                      setReportReason(e.target.value as ReportReason)
                    }
                    className="min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {(Object.keys(REASON_LABELS) as ReportReason[]).map((r) => (
                      <option key={r} value={r}>
                        {REASON_LABELS[r]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="report-details"
                    className="block text-sm font-medium text-foreground"
                  >
                    Additional Details (optional)
                  </label>
                  <textarea
                    id="report-details"
                    rows={4}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Describe why the question or answer key needs correction..."
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                {reportFeedback ? (
                  <p className="text-xs font-medium text-destructive">
                    {reportFeedback}
                  </p>
                ) : null}

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11"
                    onClick={() => setReportingQuestion(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    variant="primary"
                    className="min-h-11"
                    disabled={isReporting}
                  >
                    {isReporting ? "Submitting..." : "Submit Report"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
