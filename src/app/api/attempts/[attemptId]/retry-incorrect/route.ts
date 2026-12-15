import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createRetryIncorrectAttempt } from "@/lib/exams/service";

const uuidSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ attemptId: string }> }
) {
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

  const { attemptId } = await context.params;
  if (!uuidSchema.safeParse(attemptId).success) {
    return NextResponse.json(
      { error: "Invalid attempt identifier." },
      { status: 400 }
    );
  }

  const result = await createRetryIncorrectAttempt({
    attemptId,
    studentId: user.id,
  });

  if (!result.ok) {
    const status =
      result.code === "FORBIDDEN"
        ? 403
        : result.code === "NOT_FOUND"
          ? 404
          : result.code === "NO_QUESTIONS" || result.code === "EXAM_UNAVAILABLE"
            ? 400
            : result.code === "NOT_CONFIGURED"
              ? 503
              : 500;
    return NextResponse.json({ error: result.message }, { status });
  }

  return NextResponse.json({ attemptId: result.data.attemptId });
}

