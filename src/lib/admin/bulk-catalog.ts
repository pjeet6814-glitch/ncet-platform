import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import {
  normalizeQuestionTextForDupCheck,
  type BulkValidationCatalog,
} from "@/lib/admin/bulk-spreadsheet";

export async function loadBulkValidationCatalog(
  admin: SupabaseClient<Database>
): Promise<{ ok: true; catalog: BulkValidationCatalog } | { ok: false; message: string }> {
  const [subjectsRes, topicsRes, examsRes, existingQuestionsRes] =
    await Promise.all([
      admin
        .from("subjects")
        .select("id, slug, name")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      admin
        .from("topics")
        .select("id, subject_id, slug, name")
        .eq("is_active", true)
        .order("display_order", { ascending: true }),
      admin
        .from("exams")
        .select("id, slug, title")
        .eq("is_custom_retry", false)
        .order("created_at", { ascending: false }),
      admin.from("questions").select("question_text").range(0, 9999),
    ]);

  if (
    subjectsRes.error ||
    topicsRes.error ||
    examsRes.error ||
    existingQuestionsRes.error
  ) {
    return {
      ok: false,
      message:
        subjectsRes.error?.message ??
        topicsRes.error?.message ??
        examsRes.error?.message ??
        existingQuestionsRes.error?.message ??
        "Unable to load validation catalog.",
    };
  }

  const existingQuestionTexts = new Set<string>();
  for (const row of existingQuestionsRes.data ?? []) {
    existingQuestionTexts.add(normalizeQuestionTextForDupCheck(row.question_text));
  }

  return {
    ok: true,
    catalog: {
      subjects: subjectsRes.data ?? [],
      topics: topicsRes.data ?? [],
      exams: examsRes.data ?? [],
      existingQuestionTexts,
    },
  };
}

