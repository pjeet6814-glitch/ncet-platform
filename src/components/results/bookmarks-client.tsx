"use client";

import { useState } from "react";
import { Bookmark, Save, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AnswerOption } from "@/types/exam";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export interface BookmarkedQuestionItem {
  id: string;
  questionId: string;
  note: string;
  updatedAt: string;
  subjectName: string;
  topicName: string | null;
  difficulty: string;
  questionText: string;
  questionImageUrl: string | null;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: AnswerOption | null;
  explanation: string | null;
  lockedInActiveAttempt: boolean;
}

export function BookmarksClient({
  initialItems,
}: {
  initialItems: BookmarkedQuestionItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [notes, setNotes] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialItems.map((item) => [item.questionId, item.note]))
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleSaveNote(questionId: string) {
    setBusyId(questionId);
    setStatusMessage(null);
    const note = notes[questionId] ?? "";
    try {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId, note }),
      });
      if (!res.ok) throw new Error("Unable to update bookmark note.");
      setItems((prev) =>
        prev.map((item) =>
          item.questionId === questionId ? { ...item, note } : item
        )
      );
      setStatusMessage("Bookmark note updated.");
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Failed to save note."
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(questionId: string) {
    setBusyId(questionId);
    setStatusMessage(null);
    try {
      const res = await fetch(
        `/api/bookmarks?questionId=${encodeURIComponent(questionId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Unable to remove bookmark.");
      setItems((prev) => prev.filter((item) => item.questionId !== questionId));
      setStatusMessage("Bookmark removed.");
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Failed to remove bookmark."
      );
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Bookmark
            className="mx-auto mb-3 h-7 w-7 text-muted-foreground"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-foreground">
            No bookmarked questions yet.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            After submitting any mock test, bookmark important questions from
            Solution Review Mode to revise them here.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {statusMessage ? (
        <p className="text-sm font-medium text-primary">{statusMessage}</p>
      ) : null}

      {items.map((item) => {
        const options: { key: AnswerOption; text: string }[] = [
          { key: "A", text: item.optionA },
          { key: "B", text: item.optionB },
          { key: "C", text: item.optionC },
          { key: "D", text: item.optionD },
        ];

        return (
          <Card key={item.id}>
            <CardHeader className="border-b border-border pb-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline">{item.subjectName}</Badge>
                  {item.topicName ? (
                    <Badge variant="neutral">{item.topicName}</Badge>
                  ) : null}
                  <Badge variant="outline" className="capitalize">
                    {item.difficulty}
                  </Badge>
                </div>
                <CardDescription>
                  Saved {new Date(item.updatedAt).toLocaleDateString("en-IN")}
                </CardDescription>
              </div>
              <CardTitle className="sr-only">Bookmarked Question</CardTitle>
            </CardHeader>

            <CardContent className="space-y-4 pt-5">
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground sm:text-base">
                {item.questionText}
              </p>

              {item.questionImageUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={item.questionImageUrl}
                  alt="Bookmarked question diagram"
                  className="max-h-72 rounded-md border border-border object-contain"
                />
              ) : null}

              <div className="grid gap-2 sm:grid-cols-2">
                {options.map((opt) => {
                  const isCorrect =
                    !item.lockedInActiveAttempt &&
                    item.correctOption === opt.key;
                  return (
                    <div
                      key={opt.key}
                      className={`flex min-h-11 items-start gap-2 rounded-md border px-3 py-2 text-sm ${
                        isCorrect
                          ? "border-accent bg-accent/10 text-foreground"
                          : "border-border bg-card text-muted-foreground"
                      }`}
                    >
                      <span className="font-mono font-semibold text-foreground">
                        {opt.key}.
                      </span>
                      <span className="flex-1">{opt.text}</span>
                      {isCorrect ? (
                        <span className="text-xs font-semibold text-accent">
                          Correct
                        </span>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              {item.lockedInActiveAttempt ? (
                <div className="rounded-md border border-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground">
                  Answer key and explanation are temporarily hidden because this
                  question is part of an in-progress examination attempt.
                </div>
              ) : (
                <div className="rounded-md border border-border bg-secondary/40 px-4 py-3 text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  <span className="font-semibold text-foreground">
                    Explanation:{" "}
                  </span>
                  {item.explanation?.trim()
                    ? item.explanation
                    : "No explanation added yet."}
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:items-end">
                <div className="flex-1 space-y-1">
                  <label
                    htmlFor={`bm-note-${item.questionId}`}
                    className="block text-xs font-semibold text-foreground"
                  >
                    Personal Note
                  </label>
                  <textarea
                    id={`bm-note-${item.questionId}`}
                    rows={2}
                    value={notes[item.questionId] ?? ""}
                    onChange={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [item.questionId]: e.target.value,
                      }))
                    }
                    placeholder="Add revision notes..."
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="min-h-11"
                    disabled={busyId === item.questionId}
                    onClick={() => void handleSaveNote(item.questionId)}
                  >
                    <Save className="h-4 w-4" aria-hidden="true" />
                    Save Note
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="min-h-11 text-destructive hover:bg-destructive/10"
                    disabled={busyId === item.questionId}
                    onClick={() => void handleRemove(item.questionId)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Remove
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

