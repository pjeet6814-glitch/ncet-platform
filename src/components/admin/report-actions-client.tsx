"use client";

import { useState } from "react";
import { CheckCircle2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface AdminQuestionReportRow {
  id: string;
  questionId: string;
  questionText: string;
  correctOption: string;
  subjectName: string;
  reporterEmail: string;
  reason: string;
  details: string;
  status: "open" | "resolved";
  adminNotes: string;
  createdAt: string;
  resolvedAt: string | null;
}

const REASON_NAMES: Record<string, string> = {
  wrong_answer_key: "Wrong answer key",
  wrong_question: "Wrong / defective question",
  unclear: "Unclear wording",
  typo: "Typo / formatting",
  other: "Other",
};

export function ReportActionsClient({
  initialReports,
}: {
  initialReports: AdminQuestionReportRow[];
}) {
  const [reports, setReports] = useState(initialReports);
  const [filter, setFilter] = useState<"all" | "open" | "resolved">("open");
  const [notesById, setNotesById] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialReports.map((r) => [r.id, r.adminNotes]))
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const visible = reports.filter((r) =>
    filter === "all" ? true : r.status === filter
  );

  async function handleStatusUpdate(
    reportId: string,
    nextStatus: "open" | "resolved"
  ) {
    setBusyId(reportId);
    setFeedback(null);
    const adminNotes = notesById[reportId] ?? "";
    try {
      const res = await fetch("/api/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reportId, status: nextStatus, adminNotes }),
      });
      const payload = (await res.json()) as {
        error?: string;
        report?: { status: "open" | "resolved"; admin_notes: string; resolved_at: string | null };
      };
      if (!res.ok || !payload.report) {
        throw new Error(payload.error ?? "Unable to update report status.");
      }
      setReports((prev) =>
        prev.map((item) =>
          item.id === reportId
            ? {
                ...item,
                status: payload.report!.status,
                adminNotes: payload.report!.admin_notes,
                resolvedAt: payload.report!.resolved_at,
              }
            : item
        )
      );
      setFeedback(
        nextStatus === "resolved"
          ? "Report marked as resolved."
          : "Report reopened."
      );
    } catch (err) {
      setFeedback(
        err instanceof Error ? err.message : "Failed to update report."
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(["open", "resolved", "all"] as const).map((tab) => (
            <Button
              key={tab}
              type="button"
              size="sm"
              className="min-h-11 capitalize"
              variant={filter === tab ? "primary" : "outline"}
              onClick={() => setFilter(tab)}
            >
              {tab} (
              {tab === "all"
                ? reports.length
                : reports.filter((r) => r.status === tab).length}
              )
            </Button>
          ))}
        </div>
        {feedback ? (
          <p className="text-xs font-medium text-primary">{feedback}</p>
        ) : null}
      </div>

      {visible.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No {filter === "all" ? "" : filter} question reports found.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visible.map((report) => (
            <Card key={report.id}>
              <CardHeader className="border-b border-border pb-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant="outline"
                      className={
                        report.status === "open"
                          ? "border-destructive/40 bg-destructive/10 uppercase text-destructive"
                          : "border-accent/40 bg-accent/10 uppercase text-accent"
                      }
                    >
                      {report.status}
                    </Badge>
                    <Badge variant="outline">{report.subjectName}</Badge>
                    <Badge variant="neutral">
                      {REASON_NAMES[report.reason] ?? report.reason}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    Reported by {report.reporterEmail} on{" "}
                    {new Date(report.createdAt).toLocaleString("en-IN")}
                  </span>
                </div>
                <CardTitle className="mt-2 text-base font-semibold">
                  Question Preview (Answer Key: {report.correctOption})
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-4 pt-4">
                <p className="whitespace-pre-line text-sm text-foreground">
                  {report.questionText}
                </p>

                {report.details ? (
                  <div className="rounded-md border border-border bg-secondary/40 px-3 py-2 text-xs text-foreground sm:text-sm">
                    <span className="font-semibold">Student Note: </span>
                    {report.details}
                  </div>
                ) : null}

                <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-end">
                  <div className="flex-1 space-y-1">
                    <label
                      htmlFor={`admin-note-${report.id}`}
                      className="block text-xs font-semibold text-foreground"
                    >
                      Admin Resolution Notes
                    </label>
                    <textarea
                      id={`admin-note-${report.id}`}
                      rows={2}
                      value={notesById[report.id] ?? ""}
                      onChange={(e) =>
                        setNotesById((prev) => ({
                          ...prev,
                          [report.id]: e.target.value,
                        }))
                      }
                      placeholder="Document action taken (e.g., corrected option B to C)..."
                      className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </div>

                  {report.status === "open" ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      className="min-h-11 shrink-0"
                      disabled={busyId === report.id}
                      onClick={() =>
                        void handleStatusUpdate(report.id, "resolved")
                      }
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      Mark Resolved
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="min-h-11 shrink-0"
                      disabled={busyId === report.id}
                      onClick={() => void handleStatusUpdate(report.id, "open")}
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      Reopen
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

