import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const createReportSchema = z.object({
  questionId: z.string().uuid(),
  attemptId: z.string().uuid().optional().nullable(),
  reason: z.enum([
    "wrong_answer_key",
    "wrong_question",
    "unclear",
    "typo",
    "other",
  ]),
  details: z.string().max(2000).optional().default(""),
});

const resolveReportSchema = z.object({
  reportId: z.string().uuid(),
  status: z.enum(["open", "resolved"]),
  adminNotes: z.string().max(2000).optional().default(""),
});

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

  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid question report payload." },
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

  if (parsed.data.attemptId) {
    const { data: attempt } = await admin
      .from("attempts")
      .select("id, student_id")
      .eq("id", parsed.data.attemptId)
      .maybeSingle();

    if (!attempt || attempt.student_id !== user.id) {
      return NextResponse.json(
        { error: "Attempt ownership check failed for report." },
        { status: 403 }
      );
    }
  }

  const { data: report, error } = await admin
    .from("question_reports")
    .insert({
      question_id: parsed.data.questionId,
      attempt_id: parsed.data.attemptId ?? null,
      student_id: user.id,
      reason: parsed.data.reason,
      details: parsed.data.details.trim(),
      status: "open",
    })
    .select("id, question_id, reason, status, created_at")
    .single();

  if (error || !report) {
    return NextResponse.json(
      { error: "Unable to submit question report." },
      { status: 500 }
    );
  }

  return NextResponse.json({ report }, { status: 201 });
}

export async function PATCH(request: Request) {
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

  const { data: profile } = await admin
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile || profile.role !== "admin" || !profile.is_active) {
    return NextResponse.json(
      { error: "Administrator authorization required." },
      { status: 403 }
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

  const parsed = resolveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid report status update payload." },
      { status: 400 }
    );
  }

  const isResolved = parsed.data.status === "resolved";
  const { data: updated, error } = await admin
    .from("question_reports")
    .update({
      status: parsed.data.status,
      admin_notes: parsed.data.adminNotes.trim(),
      resolved_by: isResolved ? user.id : null,
      resolved_at: isResolved ? new Date().toISOString() : null,
    })
    .eq("id", parsed.data.reportId)
    .select("id, status, admin_notes, resolved_at")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: "Unable to update question report." },
      { status: 500 }
    );
  }

  return NextResponse.json({ report: updated });
}

