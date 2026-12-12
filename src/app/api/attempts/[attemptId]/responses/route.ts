import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { saveResponseSchema } from "@/lib/exams/schemas";
import { saveAttemptResponse } from "@/lib/exams/service";

const uuidSchema = z.string().uuid();

export async function PATCH(
  request: Request,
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = saveResponseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid response payload." },
      { status: 400 }
    );
  }

  const result = await saveAttemptResponse({
    attemptId,
    studentId: user.id,
    payload: parsed.data,
  });

  if (!result.ok) {
    const statusMap: Record<string, number> = {
      NOT_CONFIGURED: 503,
      FORBIDDEN: 403,
      NOT_FOUND: 404,
      ATTEMPT_EXPIRED: 409,
      ATTEMPT_ALREADY_SUBMITTED: 409,
      INVALID_QUESTION: 400,
      DATABASE_ERROR: 500,
    };
    return NextResponse.json(
      { error: result.message, code: result.code },
      { status: statusMap[result.code] ?? 500 }
    );
  }

  return NextResponse.json(result.data, { status: 200 });
}
