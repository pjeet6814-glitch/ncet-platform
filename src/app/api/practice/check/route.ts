import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const checkPracticeSchema = z
  .object({
    questionId: z.string().uuid(),
    mode: z.enum(["check", "reveal"]).default("check"),
    selectedOption: z.enum(["A", "B", "C", "D"]).optional(),
  })
  .refine(
    (val) => val.mode === "reveal" || val.selectedOption !== undefined,
    { message: "Please select an option before checking your answer." }
  );

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const admin = createAdminSupabaseClient();
  if (!supabase || !admin) {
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

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = checkPracticeSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid practice check request.",
      },
      { status: 400 }
    );
  }

  const { questionId, mode, selectedOption } = parsed.data;

  const { data: question, error } = await admin
    .from("questions")
    .select("id, correct_option, explanation, source_reference")
    .eq("id", questionId)
    .eq("verification_status", "approved")
    .eq("publication_status", "published")
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Unable to verify this question right now." },
      { status: 500 }
    );
  }

  if (!question) {
    return NextResponse.json(
      { error: "Published question not found." },
      { status: 404 }
    );
  }

  const isCorrect =
    selectedOption !== undefined
      ? selectedOption === question.correct_option
      : null;

  return NextResponse.json({
    questionId: question.id,
    mode,
    selectedOption: selectedOption ?? null,
    isCorrect,
    correctOption: question.correct_option,
    explanation: question.explanation,
    sourceReference: question.source_reference,
  });
}

