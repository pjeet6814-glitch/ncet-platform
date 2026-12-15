import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const bookmarkUpsertSchema = z.object({
  questionId: z.string().uuid(),
  note: z.string().max(2000).optional().default(""),
});

const questionIdQuerySchema = z.object({
  questionId: z.string().uuid(),
});

export async function GET() {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server database credentials are not configured." },
      { status: 503 }
    );
  }

  const { data: bookmarkRows, error: bmError } = await admin
    .from("question_bookmarks")
    .select("id, question_id, note, created_at, updated_at")
    .eq("student_id", user.id)
    .order("updated_at", { ascending: false });

  if (bmError) {
    return NextResponse.json(
      { error: "Unable to load bookmarks." },
      { status: 500 }
    );
  }

  const questionIds = (bookmarkRows ?? []).map((b) => b.question_id);
  if (questionIds.length === 0) {
    return NextResponse.json({ bookmarks: [] });
  }

  // Never reveal correct_option/explanation for a question currently inside an active unexpired attempt
  const nowIso = new Date().toISOString();
  const { data: activeAttempts } = await admin
    .from("attempts")
    .select("id")
    .eq("student_id", user.id)
    .eq("status", "in_progress")
    .gt("expires_at", nowIso);

  const activeAttemptIds = (activeAttempts ?? []).map((a) => a.id);
  const lockedQuestionIds = new Set<string>();
  if (activeAttemptIds.length > 0) {
    const { data: activeResponses } = await admin
      .from("responses")
      .select("question_id")
      .in("attempt_id", activeAttemptIds)
      .in("question_id", questionIds);
    for (const r of activeResponses ?? []) {
      lockedQuestionIds.add(r.question_id);
    }
  }

  const { data: questionRows, error: qError } = await admin
    .from("questions")
    .select(
      "id, subject_id, topic_id, difficulty, question_text, question_text_hi, option_a, option_b, option_c, option_d, correct_option, explanation"
    )
    .in("id", questionIds);

  if (qError) {
    return NextResponse.json(
      { error: "Unable to load bookmarked question details." },
      { status: 500 }
    );
  }

  const questionMap = new Map((questionRows ?? []).map((q) => [q.id, q]));

  return NextResponse.json({
    bookmarks: (bookmarkRows ?? []).map((b) => {
      const q = questionMap.get(b.question_id);
      const isLocked = lockedQuestionIds.has(b.question_id);
      return {
        id: b.id,
        questionId: b.question_id,
        note: b.note,
        updatedAt: b.updated_at,
        lockedInActiveAttempt: isLocked,
        questionText: q?.question_text ?? "Question unavailable",
        questionTextHi: q?.question_text_hi ?? null,
        optionA: q?.option_a ?? "",
        optionB: q?.option_b ?? "",
        optionC: q?.option_c ?? "",
        optionD: q?.option_d ?? "",
        correctOption: isLocked ? null : (q?.correct_option ?? null),
        explanation: isLocked ? null : (q?.explanation ?? null),
        difficulty: q?.difficulty ?? "moderate",
      };
    }),
  });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = bookmarkUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bookmark payload." },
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

  const { data: upserted, error } = await admin
    .from("question_bookmarks")
    .upsert(
      {
        student_id: user.id,
        question_id: parsed.data.questionId,
        note: parsed.data.note.trim(),
      },
      { onConflict: "student_id,question_id" }
    )
    .select("id, question_id, note, updated_at")
    .single();

  if (error || !upserted) {
    return NextResponse.json(
      { error: "Unable to save bookmark." },
      { status: 500 }
    );
  }

  return NextResponse.json({ bookmark: upserted });
}

export async function DELETE(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const url = new URL(request.url);
  const parsed = questionIdQuerySchema.safeParse({
    questionId: url.searchParams.get("questionId"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Valid questionId query parameter is required." },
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

  const { error } = await admin
    .from("question_bookmarks")
    .delete()
    .eq("student_id", user.id)
    .eq("question_id", parsed.data.questionId);

  if (error) {
    return NextResponse.json(
      { error: "Unable to remove bookmark." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}

