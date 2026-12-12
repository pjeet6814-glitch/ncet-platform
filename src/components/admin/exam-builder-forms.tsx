"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import {
  assignQuestionToExamAction,
  createExamAction,
  type AdminActionState,
} from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ActionFeedback } from "@/components/admin/action-feedback";

const initialState: AdminActionState = { status: "idle", message: "" };

export function CreateExamForm({
  programs,
  subjects,
  topics,
}: {
  programs: Array<{ id: string; code: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  topics: Array<{ id: string; name: string }>;
}) {
  const [state, formAction, isPending] = useActionState(
    createExamAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-4">
      <ActionFeedback state={state} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="exam-program">Exam Program</Label>
          <Select
            id="exam-program"
            name="programId"
            required
            disabled={isPending || programs.length === 0}
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exam-mode">Format Mode</Label>
          <Select
            id="exam-mode"
            name="mode"
            defaultValue="full_length"
            disabled={isPending}
          >
            <option value="full_length">Full-Length Mock</option>
            <option value="subject_wise">Subject-Wise</option>
            <option value="chapter_wise">Chapter-Wise</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exam-subject">Subject (Optional)</Label>
          <Select
            id="exam-subject"
            name="subjectId"
            defaultValue=""
            disabled={isPending}
          >
            <option value="">All / Multi-Subject</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exam-topic">Topic (Optional)</Label>
          <Select
            id="exam-topic"
            name="topicId"
            defaultValue=""
            disabled={isPending}
          >
            <option value="">All Topics</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="exam-title">Examination Title</Label>
          <Input
            id="exam-title"
            name="title"
            placeholder="e.g. NCET Mock Examination 01"
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-slug">URL Slug (Optional)</Label>
          <Input
            id="exam-slug"
            name="slug"
            placeholder="auto-generated-from-title"
            disabled={isPending}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="exam-duration">Duration (Minutes)</Label>
          <Input
            id="exam-duration"
            name="durationMinutes"
            type="number"
            min={1}
            defaultValue={60}
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-total">Planned Questions</Label>
          <Input
            id="exam-total"
            name="totalQuestions"
            type="number"
            min={1}
            defaultValue={30}
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-pos">Positive Marks</Label>
          <Input
            id="exam-pos"
            name="positiveMarks"
            type="number"
            step="0.25"
            min={0}
            defaultValue={4}
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-neg">Negative Marks</Label>
          <Input
            id="exam-neg"
            name="negativeMarks"
            type="number"
            step="0.25"
            min={0}
            defaultValue={1}
            required
            disabled={isPending}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="exam-desc">Description</Label>
          <Textarea
            id="exam-desc"
            name="description"
            placeholder="Short summary shown in the examination catalogue..."
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="exam-instructions">
            Instructions (One per line)
          </Label>
          <Textarea
            id="exam-instructions"
            name="instructionsText"
            placeholder="Each question carries 4 marks..."
            disabled={isPending}
          />
        </div>
      </div>

      <Button
        type="submit"
        size="md"
        disabled={isPending || programs.length === 0}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Creating Examination...
          </>
        ) : (
          "Create Examination (Unpublished)"
        )}
      </Button>
    </form>
  );
}

export function AssignQuestionForm({
  examId,
  approvedQuestions,
}: {
  examId: string;
  approvedQuestions: Array<{
    id: string;
    question_text: string;
    difficulty: string;
  }>;
}) {
  const [state, formAction, isPending] = useActionState(
    assignQuestionToExamAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="examId" value={examId} />
      <ActionFeedback state={state} />
      <div className="grid gap-2.5 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <Select
            name="questionId"
            required
            disabled={isPending || approvedQuestions.length === 0}
            aria-label="Select approved question"
          >
            {approvedQuestions.length === 0 ? (
              <option value="">No approved questions available</option>
            ) : (
              approvedQuestions.map((q) => (
                <option key={q.id} value={q.id}>
                  [{q.difficulty}] {q.question_text.slice(0, 75)}
                </option>
              ))
            )}
          </Select>
        </div>
        <div>
          <Input
            name="sectionLabel"
            placeholder="Section label (optional)"
            disabled={isPending}
          />
        </div>
        <Button
          type="submit"
          size="md"
          disabled={isPending || approvedQuestions.length === 0}
        >
          {isPending ? "Adding..." : "Assign Question"}
        </Button>
      </div>
    </form>
  );
}

