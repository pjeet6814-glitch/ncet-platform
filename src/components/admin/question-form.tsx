"use client";

import { useActionState, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { createQuestionAction, type AdminActionState } from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ActionFeedback } from "@/components/admin/action-feedback";

const initialState: AdminActionState = { status: "idle", message: "" };

export function CreateQuestionForm({
  subjects,
  topics,
}: {
  subjects: Array<{ id: string; name: string }>;
  topics: Array<{ id: string; subject_id: string; name: string }>;
}) {
  const [state, formAction, isPending] = useActionState(
    createQuestionAction,
    initialState
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState(
    subjects[0]?.id ?? ""
  );

  const availableTopics = useMemo(
    () => topics.filter((t) => t.subject_id === selectedSubjectId),
    [selectedSubjectId, topics]
  );

  return (
    <form action={formAction} className="space-y-4">
      <ActionFeedback state={state} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="q-subject">Subject</Label>
          <Select
            id="q-subject"
            name="subjectId"
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            required
            disabled={isPending || subjects.length === 0}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="q-topic">Topic (Optional)</Label>
          <Select
            id="q-topic"
            name="topicId"
            defaultValue=""
            disabled={isPending || availableTopics.length === 0}
          >
            <option value="">General / Unassigned</option>
            {availableTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="q-difficulty">Difficulty</Label>
          <Select
            id="q-difficulty"
            name="difficulty"
            defaultValue="medium"
            disabled={isPending}
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="q-text">Question Text</Label>
        <Textarea
          id="q-text"
          name="questionText"
          placeholder="Enter the MCQ question stem..."
          required
          disabled={isPending}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="q-image">Question Image URL (Optional)</Label>
          <Input
            id="q-image"
            name="questionImageUrl"
            type="url"
            placeholder="https://..."
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-source">Source / Reference</Label>
          <Input
            id="q-source"
            name="sourceReference"
            placeholder="e.g. NCERT Class XII Ch. 3 / Author Draft"
            disabled={isPending}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="q-opt-a">Option A</Label>
          <Input id="q-opt-a" name="optionA" required disabled={isPending} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-opt-b">Option B</Label>
          <Input id="q-opt-b" name="optionB" required disabled={isPending} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-opt-c">Option C</Label>
          <Input id="q-opt-c" name="optionC" required disabled={isPending} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="q-opt-d">Option D</Label>
          <Input id="q-opt-d" name="optionD" required disabled={isPending} />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="q-correct">Correct Option</Label>
          <Select
            id="q-correct"
            name="correctOption"
            defaultValue="A"
            disabled={isPending}
          >
            <option value="A">Option A</option>
            <option value="B">Option B</option>
            <option value="C">Option C</option>
            <option value="D">Option D</option>
          </Select>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="q-explanation">Detailed Explanation</Label>
          <Textarea
            id="q-explanation"
            name="explanation"
            placeholder="Explain why the correct answer is right and why distractors are wrong..."
            disabled={isPending}
          />
        </div>
      </div>

      <Button
        type="submit"
        size="md"
        disabled={isPending || subjects.length === 0}
      >
        {isPending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Saving Draft...
          </>
        ) : (
          "Save Question as Draft"
        )}
      </Button>
    </form>
  );
}

