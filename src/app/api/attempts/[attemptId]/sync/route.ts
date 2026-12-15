import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { syncAttemptClock } from "@/lib/exams/service";

const uuidSchema = z.string().uuid();

export async function GET(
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

  const result = await syncAttemptClock({
    attemptId,
    studentId: user.id,
  });

  if (!result.ok) {
    const statusMap: Record<string, number> = {
      NOT_CONFIGURED: 503,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      DATABASE_ERROR: 500,
    };
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: statusMap[result.code] ?? 500 }
    );
  }

  return NextResponse.json(result.data, { status: 200 });
}

