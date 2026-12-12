import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { finalizeAndGradeAttempt } from "@/lib/exams/service";

const uuidSchema = z.string().uuid();
const submitBodySchema = z.object({
  reason: z.enum(["manual", "auto_submitted"]).default("manual"),
});

export async function POST(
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

  let rawBody: unknown = {};
  try {
    const text = await request.text();
    rawBody = text ? JSON.parse(text) : {};
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = submitBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid submission reason." },
      { status: 400 }
    );
  }

  const result = await finalizeAndGradeAttempt({
    attemptId,
    studentId: user.id,
    reason: parsed.data.reason,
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
