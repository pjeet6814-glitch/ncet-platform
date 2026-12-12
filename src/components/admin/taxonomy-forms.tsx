"use client";

import { useActionState } from "react";
import { Loader2 } from "lucide-react";
import {
  createExamProgramAction,
  createSubjectAction,
  createTopicAction,
  type AdminActionState,
} from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ActionFeedback } from "@/components/admin/action-feedback";

const initialState: AdminActionState = { status: "idle", message: "" };

export function CreateProgramForm() {
  const [state, formAction, isPending] = useActionState(
    createExamProgramAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      <ActionFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="program-code">Program Code</Label>
          <Input
            id="program-code"
            name="code"
            placeholder="e.g. NCET or CUET"
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="program-name">Program Name</Label>
          <Input
            id="program-name"
            name="name"
            placeholder="Full examination name"
            required
            disabled={isPending}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="program-desc">Description</Label>
        <Input
          id="program-desc"
          name="description"
          placeholder="Short program description"
          disabled={isPending}
        />
      </div>
      <Button type="submit" size="sm" disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Adding...
          </>
        ) : (
          "Add Exam Program"
        )}
      </Button>
    </form>
  );
}

export function CreateSubjectForm({
  programs,
}: {
  programs: Array<{ id: string; code: string; name: string }>;
}) {
  const [state, formAction, isPending] = useActionState(
    createSubjectAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      <ActionFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="subject-program">Exam Program</Label>
          <Select
            id="subject-program"
            name="programId"
            required
            disabled={isPending || programs.length === 0}
          >
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="subject-category">Section Category</Label>
          <Select
            id="subject-category"
            name="sectionCategory"
            defaultValue="domain"
            disabled={isPending}
          >
            <option value="language">Language</option>
            <option value="domain">Domain Subject</option>
            <option value="teaching_aptitude">Teaching Aptitude</option>
            <option value="general_test">General Test</option>
          </Select>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="subject-name">Subject Name</Label>
          <Input
            id="subject-name"
            name="name"
            placeholder="e.g. Teaching Aptitude"
            required
            disabled={isPending}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="subject-order">Display Order</Label>
          <Input
            id="subject-order"
            name="displayOrder"
            type="number"
            min={0}
            defaultValue={0}
            disabled={isPending}
          />
        </div>
      </div>

      <Button
        type="submit"
        size="sm"
        disabled={isPending || programs.length === 0}
      >
        {isPending ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Creating...
          </>
        ) : (
          "Create Subject"
        )}
      </Button>
    </form>
  );
}

export function CreateTopicForm({
  subjects,
}: {
  subjects: Array<{ id: string; name: string }>;
}) {
  const [state, formAction, isPending] = useActionState(
    createTopicAction,
    initialState
  );

  return (
    <form action={formAction} className="space-y-3">
      <ActionFeedback state={state} />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="topic-subject">Subject</Label>
          <Select
            id="topic-subject"
            name="subjectId"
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
          <Label htmlFor="topic-order">Order</Label>
          <Input
            id="topic-order"
            name="displayOrder"
            type="number"
            min={0}
            defaultValue={0}
            disabled={isPending}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="topic-name">Topic / Chapter Name</Label>
        <Input
          id="topic-name"
          name="name"
          placeholder="e.g. Learner Characteristics & Assessment"
          required
          disabled={isPending}
        />
      </div>

      <Button
        type="submit"
        size="sm"
        disabled={isPending || subjects.length === 0}
      >
        {isPending ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            Adding...
          </>
        ) : (
          "Create Topic"
        )}
      </Button>
    </form>
  );
}

