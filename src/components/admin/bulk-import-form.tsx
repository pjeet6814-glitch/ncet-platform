"use client";

import { useActionState, useState } from "react";
import { bulkImportQuestionsAction, type AdminActionState } from "@/lib/admin/actions";
import { ActionFeedback } from "@/components/admin/action-feedback";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const initialState: AdminActionState = { status: "idle", message: "" };

interface SubjectOption {
  id: string;
  name: string;
  slug: string;
}

interface TopicOption {
  id: string;
  subject_id: string;
  name: string;
  slug: string;
}

export function BulkImportQuestionsForm({
  subjects,
  topics,
}: {
  subjects: SubjectOption[];
  topics: TopicOption[];
}) {
  const [state, action, pending] = useActionState(bulkImportQuestionsAction, initialState);
  const [rawJson, setRawJson] = useState("");
  const [showSlugs, setShowSlugs] = useState(false);

  function handleInsertTemplate() {
    const firstSubject = subjects[0];
    const matchingTopic = firstSubject
      ? topics.find((topic) => topic.subject_id === firstSubject.id)
      : undefined;

    const template = [
      {
        subjectSlug: firstSubject?.slug ?? "english-language",
        ...(matchingTopic ? { topicSlug: matchingTopic.slug } : {}),
        questionText: "Replace with verified question text from official NTA paper.",
        optionA: "Option A text",
        optionB: "Option B text",
        optionC: "Option C text",
        optionD: "Option D text",
        correctOption: "A",
        explanation: "Replace with verified explanation referencing the official final answer key.",
        difficulty: "medium",
        sourceReference: "NTA NCET <Year> Shift <N> Official Answer Key (Q.<No>)",
      },
    ];

    setRawJson(JSON.stringify(template, null, 2));
  }

  return (
    <form action={action} className="space-y-4">
      <ActionFeedback state={state} />
      <div className="rounded-md border border-border bg-muted/40 px-3 py-2.5 text-xs text-muted-foreground space-y-1.5">
        <p>
          Paste a JSON array (1–100 items) compiled from official NTA NCET response sheets or final
          answer keys. Every item requires a traceable{" "}
          <code className="text-foreground">sourceReference</code> and enters as{" "}
          <strong className="text-foreground">Draft / Unpublished</strong>.
        </p>
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <Button type="button" variant="outline" size="sm" onClick={handleInsertTemplate}>
            Insert JSON template
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setShowSlugs((prev) => !prev)}
          >
            {showSlugs ? "Hide subject/topic slugs" : `View valid slugs (${subjects.length})`}
          </Button>
        </div>
        {showSlugs ? (
          <div className="mt-2 max-h-40 overflow-y-auto rounded border border-border bg-background p-2 space-y-1.5">
            {subjects.map((subject) => {
              const subjectTopics = topics.filter((t) => t.subject_id === subject.id);
              return (
                <div key={subject.id} className="text-[11px] leading-relaxed">
                  <span className="font-semibold text-foreground">{subject.name}:</span>{" "}
                  <code>{subject.slug}</code>
                  {subjectTopics.length > 0 ? (
                    <span className="text-muted-foreground">
                      {" "}
                      — topics: {subjectTopics.map((t) => t.slug).join(", ")}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bulk-json">Question JSON payload</Label>
        <Textarea
          id="bulk-json"
          name="bulkJson"
          rows={10}
          required
          value={rawJson}
          onChange={(e) => setRawJson(e.target.value)}
          placeholder='[{"subjectSlug": "teaching-aptitude", "questionText": "...", "optionA": "...", "optionB": "...", "optionC": "...", "optionD": "...", "correctOption": "A", "explanation": "...", "difficulty": "medium", "sourceReference": "NTA NCET 2024 Official Answer Key"}]'
          className="font-mono text-xs"
        />
      </div>

      <Button type="submit" disabled={pending || subjects.length === 0}>
        {pending ? "Importing Drafts..." : "Import Questions as Draft"}
      </Button>
    </form>
  );
}
