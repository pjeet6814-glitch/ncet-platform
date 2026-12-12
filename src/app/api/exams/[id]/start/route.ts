import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { startOrResumeAttempt } from "@/lib/exams/service";

const uuidSchema = z.string().uuid();

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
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

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: "Invalid examination identifier." },
      { status: 400 }
    );
  }

  const result = await startOrResumeAttempt({
    examId: id,
    studentId: user.id,
  });

  if (!result.ok) {
    const statusMap: Record<string, number> = {
      NOT_CONFIGURED: 503,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      EXAM_UNAVAILABLE: 409,
      NO_QUESTIONS: 409,
      DATABASE_ERROR: 500,
    };
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: statusMap[result.code] ?? 500 }
    );
  }

  return NextResponse.json(result.data, { status: 200 });
}
