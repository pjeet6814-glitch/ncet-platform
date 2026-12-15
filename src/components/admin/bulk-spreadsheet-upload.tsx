"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
} from "lucide-react";
import type { BulkValidatedRow } from "@/lib/admin/bulk-spreadsheet";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ImportSummary {
  created: number;
  skipped: number;
  failed: number;
  errorRows: Array<{
    rowNumber: number;
    subject: string;
    question_text_en: string;
    errors: string[];
  }>;
}

function escapeCsvCell(value: string): string {
  if (
    value.includes(",") ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r")
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function BulkSpreadsheetUpload() {
  const router = useRouter();
  const [rows, setRows] = useState<BulkValidatedRow[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isRevalidating, setIsRevalidating] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);

  const stats = useMemo(() => {
    let valid = 0;
    let invalid = 0;
    let skipped = 0;
    for (const r of rows) {
      if (r.skip) skipped += 1;
      else if (r.errors.length === 0) valid += 1;
      else invalid += 1;
    }
    return { valid, invalid, skipped };
  }, [rows]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsParsing(true);
    setErrorMessage(null);
    setSummary(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/admin/questions/bulk-preview", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        rows?: BulkValidatedRow[];
        error?: string;
      };
      if (!res.ok || !payload.rows) {
        throw new Error(payload.error ?? "Unable to parse spreadsheet.");
      }
      setRows(payload.rows);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Spreadsheet parsing failed."
      );
      setRows([]);
    } finally {
      setIsParsing(false);
    }
  }

  function updateRowField(
    rowNumber: number,
    field: keyof BulkValidatedRow,
    value: string | boolean
  ) {
    setRows((prev) =>
      prev.map((row) =>
        row.rowNumber === rowNumber ? { ...row, [field]: value } : row
      )
    );
  }

  async function handleRevalidate() {
    if (rows.length === 0) return;
    setIsRevalidating(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/admin/questions/bulk-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const payload = (await res.json()) as {
        rows?: BulkValidatedRow[];
        error?: string;
      };
      if (!res.ok || !payload.rows) {
        throw new Error(payload.error ?? "Unable to re-validate rows.");
      }
      setRows(payload.rows);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Re-validation failed."
      );
    } finally {
      setIsRevalidating(false);
    }
  }

  async function handleImport() {
    if (rows.length === 0) return;
    setIsImporting(true);
    setErrorMessage(null);
    setSummary(null);

    try {
      const res = await fetch("/api/admin/questions/bulk-import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const payload = (await res.json()) as ImportSummary & { error?: string };
      if (!res.ok || payload.created === undefined) {
        throw new Error(payload.error ?? "Bulk import failed.");
      }
      setSummary(payload);
      if (payload.created > 0) {
        router.refresh();
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unable to import questions."
      );
    } finally {
      setIsImporting(false);
    }
  }

  function handleDownloadErrorReport() {
    if (!summary || summary.errorRows.length === 0) return;
    const header = "row_number,subject,question_text_en,errors";
    const lines = summary.errorRows.map((item) =>
      [
        String(item.rowNumber),
        escapeCsvCell(item.subject),
        escapeCsvCell(item.question_text_en),
        escapeCsvCell(item.errors.join("; ")),
      ].join(",")
    );
    const blob = new Blob([[header, ...lines].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ncet-bulk-import-errors.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-secondary/30 p-3.5">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-foreground sm:text-sm">
            Download Spreadsheet Template
          </p>
          <p className="text-xs text-muted-foreground">
            Supports English + optional Hindi columns, marks overrides, image
            URLs, and section tags. Imports enter strictly as{" "}
            <strong className="text-foreground">Draft / Unpublished</strong>.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <a href="/api/admin/questions/template?format=csv" download>
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV Template
            </a>
          </Button>
          <Button variant="outline" size="sm" asChild className="min-h-11">
            <a href="/api/admin/questions/template?format=xlsx" download>
              <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
              XLSX Template
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label
          htmlFor="bulk-spreadsheet-file"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-secondary/60"
        >
          <Upload className="h-4 w-4 text-primary" aria-hidden="true" />
          {isParsing
            ? "Parsing File..."
            : fileName
              ? `Selected: ${fileName}`
              : "Choose .CSV or .XLSX File"}
          <input
            id="bulk-spreadsheet-file"
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => void handleFileSelect(e)}
            className="sr-only"
          />
        </label>

        {rows.length > 0 ? (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              disabled={isRevalidating}
              onClick={() => void handleRevalidate()}
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              {isRevalidating ? "Checking..." : "Re-validate Edits"}
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              className="min-h-11"
              disabled={isImporting || stats.valid === 0}
              onClick={() => void handleImport()}
            >
              {isImporting
                ? "Importing Drafts..."
                : `Import ${stats.valid} Valid Row(s) as Draft`}
            </Button>
          </>
        ) : null}
      </div>

      {errorMessage ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive sm:text-sm">
          {errorMessage}
        </div>
      ) : null}

      {summary ? (
        <div className="space-y-3 rounded-md border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              Import Complete
            </p>
            {summary.errorRows.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="min-h-11"
                onClick={handleDownloadErrorReport}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download Error Report (.csv)
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3 text-xs font-semibold">
            <Badge
              variant="outline"
              className="border-accent/40 bg-accent/10 text-accent"
            >
              Created Drafts: {summary.created}
            </Badge>
            <Badge variant="neutral">Skipped: {summary.skipped}</Badge>
            <Badge
              variant="outline"
              className={
                summary.failed > 0
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : ""
              }
            >
              Failed: {summary.failed}
            </Badge>
          </div>
        </div>
      ) : null}

      {rows.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2 text-xs">
            <Badge variant="outline">Parsed: {rows.length}</Badge>
            <Badge
              variant="outline"
              className="border-accent/40 bg-accent/10 text-accent"
            >
              Valid: {stats.valid}
            </Badge>
            <Badge
              variant="outline"
              className={
                stats.invalid > 0
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : ""
              }
            >
              With Errors: {stats.invalid}
            </Badge>
            <Badge variant="neutral">Skipped: {stats.skipped}</Badge>
          </div>

          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead className="border-b border-border bg-secondary/40 text-muted-foreground">
                <tr>
                  <th className="px-2.5 py-2 font-semibold">Row</th>
                  <th className="px-2.5 py-2 font-semibold">Skip</th>
                  <th className="px-2.5 py-2 font-semibold">Status</th>
                  <th className="px-2.5 py-2 font-semibold">Subject / Topic</th>
                  <th className="px-2.5 py-2 font-semibold">
                    Question (EN) &amp; Options
                  </th>
                  <th className="px-2.5 py-2 font-semibold">Key / Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.map((row) => (
                  <tr
                    key={row.rowNumber}
                    className={
                      row.skip
                        ? "bg-muted/30 opacity-60"
                        : row.errors.length > 0
                          ? "bg-destructive/5"
                          : ""
                    }
                  >
                    <td className="px-2.5 py-2 font-mono font-semibold">
                      {row.rowNumber}
                    </td>
                    <td className="px-2.5 py-2">
                      <input
                        type="checkbox"
                        checked={Boolean(row.skip)}
                        onChange={(e) =>
                          updateRowField(row.rowNumber, "skip", e.target.checked)
                        }
                        aria-label={`Skip row ${row.rowNumber}`}
                        className="h-5 w-5 accent-primary"
                      />
                    </td>
                    <td className="px-2.5 py-2 align-top">
                      {row.skip ? (
                        <Badge variant="neutral">Skipped</Badge>
                      ) : row.errors.length === 0 ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-accent">
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Ready
                        </span>
                      ) : (
                        <div className="space-y-1 text-destructive">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                            {row.errors.length} error(s)
                          </span>
                          <ul className="list-disc pl-4 text-[11px]">
                            {row.errors.map((err, i) => (
                              <li key={i}>{err}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </td>
                    <td className="px-2.5 py-2 align-top space-y-1.5">
                      <input
                        type="text"
                        value={row.subject}
                        onChange={(e) =>
                          updateRowField(row.rowNumber, "subject", e.target.value)
                        }
                        placeholder="subject slug or name"
                        className="w-36 rounded border border-border bg-background px-2 py-1 text-xs"
                      />
                      <input
                        type="text"
                        value={row.topic}
                        onChange={(e) =>
                          updateRowField(row.rowNumber, "topic", e.target.value)
                        }
                        placeholder="topic (optional)"
                        className="w-36 rounded border border-border bg-background px-2 py-1 text-xs"
                      />
                    </td>
                    <td className="px-2.5 py-2 align-top space-y-1.5">
                      <textarea
                        rows={2}
                        value={row.question_text_en}
                        onChange={(e) =>
                          updateRowField(
                            row.rowNumber,
                            "question_text_en",
                            e.target.value
                          )
                        }
                        className="w-full min-w-64 rounded border border-border bg-background px-2 py-1 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-1">
                        <input
                          type="text"
                          value={row.option_a}
                          onChange={(e) =>
                            updateRowField(row.rowNumber, "option_a", e.target.value)
                          }
                          placeholder="Option A"
                          className="rounded border border-border bg-background px-2 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          value={row.option_b}
                          onChange={(e) =>
                            updateRowField(row.rowNumber, "option_b", e.target.value)
                          }
                          placeholder="Option B"
                          className="rounded border border-border bg-background px-2 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          value={row.option_c}
                          onChange={(e) =>
                            updateRowField(row.rowNumber, "option_c", e.target.value)
                          }
                          placeholder="Option C"
                          className="rounded border border-border bg-background px-2 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          value={row.option_d}
                          onChange={(e) =>
                            updateRowField(row.rowNumber, "option_d", e.target.value)
                          }
                          placeholder="Option D"
                          className="rounded border border-border bg-background px-2 py-1 text-[11px]"
                        />
                      </div>
                    </td>
                    <td className="px-2.5 py-2 align-top space-y-1.5">
                      <input
                        type="text"
                        value={row.correct_option}
                        onChange={(e) =>
                          updateRowField(
                            row.rowNumber,
                            "correct_option",
                            e.target.value
                          )
                        }
                        placeholder="A/B/C/D"
                        className="w-20 rounded border border-border bg-background px-2 py-1 text-xs font-mono uppercase"
                      />
                      <select
                        value={row.difficulty}
                        onChange={(e) =>
                          updateRowField(
                            row.rowNumber,
                            "difficulty",
                            e.target.value
                          )
                        }
                        className="w-24 rounded border border-border bg-background px-2 py-1 text-xs"
                      >
                        <option value="easy">easy</option>
                        <option value="medium">medium</option>
                        <option value="hard">hard</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}

