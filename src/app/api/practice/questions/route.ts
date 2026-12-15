import { NextResponse } from "next/server";
import { z } from "zod";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { loadPracticeQuestionsForSelection } from "@/lib/practice/service";

const querySchema = z.object({
  subjectId: z.string().uuid(),
  topicId: z.union([z.literal("all"), z.string().uuid()]),
  difficulty: z.enum(["", "easy", "medium", "hard"]).optional(),
});

export async function GET(request: Request) {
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

  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    subjectId: searchParams.get("subjectId") ?? "",
    topicId: searchParams.get("topicId") ?? "",
    difficulty: searchParams.get("difficulty") ?? "",
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid subject or topic filter." },
      { status: 400 }
    );
  }

  const result = await loadPracticeQuestionsForSelection({
    subjectId: parsed.data.subjectId,
    topicId: parsed.data.topicId,
    difficulty: parsed.data.difficulty || undefined,
  });

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ questions: result.questions });
}

