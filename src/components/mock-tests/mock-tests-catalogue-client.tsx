"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, HelpCircle, Search, X } from "lucide-react";
import type { PublicExamSummary } from "@/lib/exams/catalogue";
import {
  filterPublishedExams,
  getDistinctExamSubjects,
} from "@/lib/exams/filter";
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

function formatModeLabel(mode: "full_length" | "subject_wise" | "chapter_wise") {
  if (mode === "full_length") return "Full-Length Mock";
  if (mode === "subject_wise") return "Subject-Wise";
  return "Chapter-Wise";
}

interface MockTestsCatalogueClientProps {
  exams: PublicExamSummary[];
  initialQuery?: string;
  initialSubject?: string;
}

export function MockTestsCatalogueClient({
  exams,
  initialQuery = "",
  initialSubject = "",
}: MockTestsCatalogueClientProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedSubject, setSelectedSubject] = useState(initialSubject);

  const distinctSubjects = useMemo(() => getDistinctExamSubjects(exams), [exams]);

  const filteredExams = useMemo(
    () =>
      filterPublishedExams(exams, {
        query,
        subject: selectedSubject,
      }),
    [exams, query, selectedSubject]
  );

  const hasActiveFilter = query.trim().length > 0 || selectedSubject.length > 0;

  return (
    <div className="space-y-6">
      {/* Search and Subject Filter Bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mock tests by subject, date, shift, or code (e.g. Chemistry, 17 Apr, Shift 1)..."
            aria-label="Search mock tests"
            className="pl-9 pr-9"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-subtle-foreground transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : null}
        </div>

        {distinctSubjects.length > 1 ? (
          <div className="sm:w-64">
            <label htmlFor="mock-test-subject-filter" className="sr-only">
              Filter by subject
            </label>
            <select
              id="mock-test-subject-filter"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              aria-label="Filter mock tests by subject"
              className="h-10 w-full rounded-md border border-border-strong bg-background px-3 text-sm text-foreground transition-colors hover:border-slate-400 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-accent"
            >
              <option value="">All Subjects ({distinctSubjects.length})</option>
              {distinctSubjects.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        {hasActiveFilter ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setQuery("");
              setSelectedSubject("");
            }}
          >
            Reset
          </Button>
        ) : null}
      </div>

      {/* Live Result Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>
          Showing <strong className="font-semibold text-foreground">{filteredExams.length}</strong>{" "}
          of <strong className="font-semibold text-foreground">{exams.length}</strong>{" "}
          published {exams.length === 1 ? "test" : "tests"}
          {query.trim() ? ` matching "${query.trim()}"` : ""}
        </span>
      </div>

      {/* Empty Search Result State */}
      {filteredExams.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border-strong bg-surface p-8 text-center sm:p-10">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-primary">
            <Search className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-foreground">
            No matching mock tests found
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground">
            Try a different subject name, exam date, shift number, or paper code, or reset your filters.
          </p>
          <div className="mt-5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setQuery("");
                setSelectedSubject("");
              }}
            >
              Clear Search &amp; Filters
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredExams.map((exam) => (
            <Card key={exam.id} className="flex flex-col justify-between">
              <div>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="primary">{exam.programCode}</Badge>
                    <Badge variant="neutral">{formatModeLabel(exam.mode)}</Badge>
                    {exam.subjectName ? (
                      <Badge variant="outline">{exam.subjectName}</Badge>
                    ) : null}
                    {exam.activeAttemptId ? (
                      <Badge variant="primary">In Progress</Badge>
                    ) : null}
                  </div>
                  <CardTitle className="mt-2">{exam.title}</CardTitle>
                  {exam.description ? (
                    <CardDescription>{exam.description}</CardDescription>
                  ) : null}
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3 rounded-md border border-border bg-surface p-3 text-xs">
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{exam.durationMinutes} mins</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <HelpCircle className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      <span>{exam.totalQuestions} questions</span>
                    </div>
                    <div className="col-span-2 font-mono text-[11px] text-subtle-foreground">
                      Marking: +{exam.positiveMarks} / -{exam.negativeMarks}
                    </div>
                  </div>
                </CardContent>
              </div>
              <CardFooter className="justify-between bg-surface/60">
                <span className="text-xs font-medium text-subtle-foreground">
                  {exam.activeAttemptId ? "Active session" : "Free access"}
                </span>
                {exam.activeAttemptId ? (
                  <Button variant="primary" size="sm" asChild className="min-h-11">
                    <Link href={`/exam/${exam.activeAttemptId}`}>
                      Resume Test
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button variant="primary" size="sm" asChild className="min-h-11">
                    <Link href={`/mock-tests/${exam.id}`}>
                      View &amp; Start
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

