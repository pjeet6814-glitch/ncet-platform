import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { verifyAdminActor } from "@/lib/admin/service";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { loadBulkValidationCatalog } from "@/lib/admin/bulk-catalog";
import { validateBulkRows } from "@/lib/admin/bulk-spreadsheet";

const importRowSchema = z.object({
  rowNumber: z.number().int().min(1),
  skip: z.boolean().optional().default(false),
  exam: z.string().default(""),
  section: z.string().default(""),
  subject: z.string().default(""),
  topic: z.string().default(""),
  difficulty: z.string().default("medium"),
  question_text_en: z.string().default(""),
  question_text_hi: z.string().default(""),
  option_a: z.string().default(""),
  option_b: z.string().default(""),
  option_c: z.string().default(""),
  option_d: z.string().default(""),
  option_a_hi: z.string().default(""),
  option_b_hi: z.string().default(""),
  option_c_hi: z.string().default(""),
  option_d_hi: z.string().default(""),
  correct_option: z.string().default(""),
  explanation: z.string().default(""),
  marks: z.string().default(""),
  negative_marks: z.string().default(""),
  image_url: z.string().default(""),
});

export async function POST(request: Request) {
  const actor = await verifyAdminActor();
  if (!actor.ok) {
    return NextResponse.json(
      { error: actor.message },
      { status: actor.message.includes("Authentication") ? 401 : 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = z
    .object({ rows: z.array(importRowSchema).min(1).max(500) })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bulk import payload." },
      { status: 400 }
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server database credentials are not configured." },
      { status: 503 }
    );
  }

  const catalogResult = await loadBulkValidationCatalog(admin);
  if (!catalogResult.ok) {
    return NextResponse.json(
      { error: catalogResult.message },
      { status: 500 }
    );
  }

  const validated = validateBulkRows(parsed.data.rows, catalogResult.catalog);

  let created = 0;
  let skipped = 0;
  const errorRows: Array<{
    rowNumber: number;
    subject: string;
    question_text_en: string;
    errors: string[];
  }> = [];

  // Track next question_order per exam when linking imported drafts to an existing exam
  const examNextOrder = new Map<string, number>();

  for (const row of validated) {
    if (row.skip) {
      skipped += 1;
      continue;
    }

    if (
      row.errors.length > 0 ||
      !row.resolvedSubjectId ||
      !row.normalizedCorrectOption
    ) {
      errorRows.push({
        rowNumber: row.rowNumber,
        subject: row.subject,
        question_text_en: row.question_text_en,
        errors:
          row.errors.length > 0 ? row.errors : ["Validation check failed."],
      });
      continue;
    }

    // Always create bulk-imported questions strictly as Draft / Unpublished
    const { data: insertedQ, error: insertError } = await admin
      .from("questions")
      .insert({
        subject_id: row.resolvedSubjectId,
        topic_id: row.resolvedTopicId,
        question_text: row.question_text_en.trim(),
        question_text_hi: row.question_text_hi.trim() || null,
        question_image_url: row.image_url.trim() || null,
        question_type: "mcq_single",
        option_a: row.option_a.trim(),
        option_b: row.option_b.trim(),
        option_c: row.option_c.trim(),
        option_d: row.option_d.trim(),
        option_a_hi: row.option_a_hi.trim() || null,
        option_b_hi: row.option_b_hi.trim() || null,
        option_c_hi: row.option_c_hi.trim() || null,
        option_d_hi: row.option_d_hi.trim() || null,
        correct_option: row.normalizedCorrectOption,
        explanation: row.explanation.trim(),
        difficulty: row.normalizedDifficulty,
        source_reference: "Bulk Spreadsheet Upload (Draft)",
        verification_status: "draft",
        publication_status: "unpublished",
        created_by: actor.adminId,
      })
      .select("id")
      .single();

    if (insertError || !insertedQ) {
      errorRows.push({
        rowNumber: row.rowNumber,
        subject: row.subject,
        question_text_en: row.question_text_en,
        errors: [insertError?.message ?? "Database insert failed."],
      });
      continue;
    }

    if (row.resolvedExamId) {
      let nextOrder = examNextOrder.get(row.resolvedExamId);
      if (nextOrder === undefined) {
        const { data: maxRow } = await admin
          .from("exam_questions")
          .select("question_order")
          .eq("exam_id", row.resolvedExamId)
          .order("question_order", { ascending: false })
          .limit(1)
          .maybeSingle();
        nextOrder = (maxRow?.question_order ?? 0) + 1;
      }

      const { error: linkError } = await admin.from("exam_questions").insert({
        exam_id: row.resolvedExamId,
        question_id: insertedQ.id,
        question_order: nextOrder,
        section_label: row.section.trim() || "General",
        positive_marks_override: row.normalizedMarks,
        negative_marks_override: row.normalizedNegativeMarks,
      });

      if (!linkError) {
        examNextOrder.set(row.resolvedExamId, nextOrder + 1);
      }
    }

    created += 1;
  }

  revalidatePath("/admin/questions");
  revalidatePath("/admin");

  return NextResponse.json({
    created,
    skipped,
    failed: errorRows.length,
    errorRows,
  });
}

