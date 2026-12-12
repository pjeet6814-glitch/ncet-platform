"use server";

import { revalidatePath } from "next/cache";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { verifyAdminActor } from "@/lib/admin/service";
import {
  assignExamQuestionSchema,
  examCreateSchema,
  examProgramSchema,
  parseBulkQuestionJson,
  questionSchema,
  resolveQuestionWorkflowTransition,
  slugifyText,
  subjectSchema,
  topicSchema,
  type QuestionWorkflowAction,
} from "@/lib/admin/schemas";

export interface AdminActionState {
  status: "idle" | "error" | "success";
  message: string;
}

function getClientOrError() {
  return createAdminSupabaseClient();
}

export async function createExamProgramAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = examProgramSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid program details.",
    };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  const { error } = await admin.from("exam_programs").insert({
    code: parsed.data.code,
    name: parsed.data.name,
    description: parsed.data.description,
    is_active: true,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/subjects");
  revalidatePath("/admin");
  return { status: "success", message: `Program ${parsed.data.code} added.` };
}

export async function createSubjectAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = subjectSchema.safeParse({
    programId: formData.get("programId"),
    name: formData.get("name"),
    slug: formData.get("slug") ?? undefined,
    sectionCategory: formData.get("sectionCategory") ?? "domain",
    displayOrder: formData.get("displayOrder") ?? 0,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid subject input.",
    };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  const slug =
    parsed.data.slug && parsed.data.slug.length > 0
      ? slugifyText(parsed.data.slug)
      : slugifyText(parsed.data.name);

  if (!slug) {
    return { status: "error", message: "Unable to derive a valid slug." };
  }

  const { error } = await admin.from("subjects").insert({
    program_id: parsed.data.programId,
    name: parsed.data.name,
    slug,
    section_category: parsed.data.sectionCategory,
    display_order: parsed.data.displayOrder,
    is_active: true,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/questions");
  revalidatePath("/admin/exams");
  revalidatePath("/admin");
  return { status: "success", message: `Subject "${parsed.data.name}" created.` };
}

export async function toggleSubjectActiveAction(formData: FormData) {
  const actor = await verifyAdminActor();
  if (!actor.ok) return;

  const subjectId = String(formData.get("subjectId") ?? "");
  const nextActive = formData.get("nextActive") === "true";
  const admin = getClientOrError();
  if (!admin || !subjectId) return;

  await admin
    .from("subjects")
    .update({ is_active: nextActive })
    .eq("id", subjectId);

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/questions");
}

export async function createTopicAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = topicSchema.safeParse({
    subjectId: formData.get("subjectId"),
    name: formData.get("name"),
    slug: formData.get("slug") ?? undefined,
    displayOrder: formData.get("displayOrder") ?? 0,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid topic input.",
    };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  const slug =
    parsed.data.slug && parsed.data.slug.length > 0
      ? slugifyText(parsed.data.slug)
      : slugifyText(parsed.data.name);

  if (!slug) {
    return { status: "error", message: "Unable to derive a valid slug." };
  }

  const { error } = await admin.from("topics").insert({
    subject_id: parsed.data.subjectId,
    name: parsed.data.name,
    slug,
    display_order: parsed.data.displayOrder,
    is_active: true,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/subjects");
  revalidatePath("/admin/questions");
  revalidatePath("/admin");
  return { status: "success", message: `Topic "${parsed.data.name}" created.` };
}

export async function createQuestionAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = questionSchema.safeParse({
    subjectId: formData.get("subjectId"),
    topicId: formData.get("topicId") ?? "",
    questionText: formData.get("questionText"),
    questionImageUrl: formData.get("questionImageUrl") ?? "",
    optionA: formData.get("optionA"),
    optionB: formData.get("optionB"),
    optionC: formData.get("optionC"),
    optionD: formData.get("optionD"),
    correctOption: formData.get("correctOption"),
    explanation: formData.get("explanation") ?? "",
    difficulty: formData.get("difficulty") ?? "medium",
    sourceReference: formData.get("sourceReference") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid question payload.",
    };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  // Always created as draft + unpublished so editorial verification is enforced
  const { error } = await admin.from("questions").insert({
    subject_id: parsed.data.subjectId,
    topic_id: parsed.data.topicId,
    question_text: parsed.data.questionText,
    question_image_url: parsed.data.questionImageUrl,
    question_type: "mcq_single",
    option_a: parsed.data.optionA,
    option_b: parsed.data.optionB,
    option_c: parsed.data.optionC,
    option_d: parsed.data.optionD,
    correct_option: parsed.data.correctOption,
    explanation: parsed.data.explanation,
    difficulty: parsed.data.difficulty,
    source_reference: parsed.data.sourceReference,
    verification_status: "draft",
    publication_status: "unpublished",
    created_by: actor.adminId,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/questions");
  revalidatePath("/admin");
  return {
    status: "success",
    message: "Question saved as Draft. Verify and approve before publishing.",
  };
}

export async function transitionQuestionWorkflowAction(formData: FormData) {
  const actor = await verifyAdminActor();
  if (!actor.ok) return;

  const questionId = String(formData.get("questionId") ?? "");
  const action = String(formData.get("action") ?? "") as QuestionWorkflowAction;
  const admin = getClientOrError();
  if (!admin || !questionId) return;

  const { data: current } = await admin
    .from("questions")
    .select("verification_status, publication_status")
    .eq("id", questionId)
    .maybeSingle();

  if (!current) return;

  const resolved = resolveQuestionWorkflowTransition(
    current.verification_status,
    current.publication_status,
    action
  );
  if (!resolved.ok) return;

  const nowIso = new Date().toISOString();
  await admin
    .from("questions")
    .update({
      verification_status: resolved.nextVerification,
      publication_status: resolved.nextPublication,
      ...(action === "verify"
        ? { verified_by: actor.adminId, verified_at: nowIso }
        : {}),
      ...(action === "approve"
        ? { approved_by: actor.adminId, approved_at: nowIso }
        : {}),
    })
    .eq("id", questionId);

  revalidatePath("/admin/questions");
  revalidatePath("/admin/exams");
  revalidatePath("/admin");
}

export async function bulkImportQuestionsAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) {
    return { status: "error", message: actor.message };
  }

  const parsed = parseBulkQuestionJson(String(formData.get("bulkJson") ?? ""));
  if (!parsed.ok) {
    return { status: "error", message: parsed.message };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Supabase service client is not configured." };
  }

  const [subjectsRes, topicsRes] = await Promise.all([
    admin.from("subjects").select("id, slug").eq("is_active", true),
    admin.from("topics").select("id, subject_id, slug").eq("is_active", true),
  ]);

  if (subjectsRes.error || topicsRes.error) {
    return {
      status: "error",
      message:
        subjectsRes.error?.message ??
        topicsRes.error?.message ??
        "Could not load subjects or topics for import.",
    };
  }

  const subjectBySlug = new Map(
    (subjectsRes.data ?? []).map((subject) => [subject.slug.toLowerCase(), subject.id]),
  );
  const topicByKey = new Map(
    (topicsRes.data ?? []).map((topic) => [
      `${topic.subject_id}:${topic.slug.toLowerCase()}`,
      topic.id,
    ]),
  );

  const rows: Array<{
    subject_id: string;
    topic_id: string | null;
    question_text: string;
    question_image_url: string | null;
    question_type: "mcq_single";
    option_a: string;
    option_b: string;
    option_c: string;
    option_d: string;
    correct_option: "A" | "B" | "C" | "D";
    explanation: string;
    difficulty: "easy" | "medium" | "hard";
    source_reference: string;
    verification_status: "draft";
    publication_status: "unpublished";
    created_by: string;
  }> = [];

  for (let index = 0; index < parsed.items.length; index += 1) {
    const item = parsed.items[index];
    const itemNumber = index + 1;
    const subjectId = subjectBySlug.get(item.subjectSlug.toLowerCase());
    if (!subjectId) {
      return {
        status: "error",
        message: `Item ${itemNumber}: Unknown active subjectSlug "${item.subjectSlug}".`,
      };
    }

    let topicId: string | null = null;
    if (item.topicSlug) {
      topicId = topicByKey.get(`${subjectId}:${item.topicSlug.toLowerCase()}`) ?? null;
      if (!topicId) {
        return {
          status: "error",
          message: `Item ${itemNumber}: Unknown topicSlug "${item.topicSlug}" for subject "${item.subjectSlug}".`,
        };
      }
    }

    rows.push({
      subject_id: subjectId,
      topic_id: topicId,
      question_text: item.questionText,
      question_image_url: item.questionImageUrl ? item.questionImageUrl : null,
      question_type: "mcq_single",
      option_a: item.optionA,
      option_b: item.optionB,
      option_c: item.optionC,
      option_d: item.optionD,
      correct_option: item.correctOption,
      explanation: item.explanation,
      difficulty: item.difficulty,
      source_reference: item.sourceReference,
      verification_status: "draft",
      publication_status: "unpublished",
      created_by: actor.adminId,
    });
  }

  const { error } = await admin.from("questions").insert(rows);
  if (error) {
    return { status: "error", message: error.message };
  }

  revalidatePath("/admin/questions");
  revalidatePath("/admin");
  return {
    status: "success",
    message: `Imported ${rows.length} question(s) as Draft. Verify and approve before publishing.`,
  };
}

export async function createExamAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = examCreateSchema.safeParse({
    programId: formData.get("programId"),
    subjectId: formData.get("subjectId") ?? "",
    topicId: formData.get("topicId") ?? "",
    title: formData.get("title"),
    slug: formData.get("slug") ?? undefined,
    description: formData.get("description") ?? "",
    mode: formData.get("mode"),
    durationMinutes: formData.get("durationMinutes"),
    totalQuestions: formData.get("totalQuestions"),
    positiveMarks: formData.get("positiveMarks") ?? 4,
    negativeMarks: formData.get("negativeMarks") ?? 1,
    instructionsText: formData.get("instructionsText") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Invalid exam details.",
    };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  const baseSlug =
    parsed.data.slug && parsed.data.slug.length > 0
      ? slugifyText(parsed.data.slug)
      : slugifyText(parsed.data.title);

  if (!baseSlug) {
    return { status: "error", message: "Unable to derive a valid exam slug." };
  }

  const instructions = parsed.data.instructionsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const { error } = await admin.from("exams").insert({
    program_id: parsed.data.programId,
    subject_id: parsed.data.subjectId,
    topic_id: parsed.data.topicId,
    title: parsed.data.title,
    slug: baseSlug,
    description: parsed.data.description,
    mode: parsed.data.mode,
    duration_minutes: parsed.data.durationMinutes,
    total_questions: parsed.data.totalQuestions,
    positive_marks: parsed.data.positiveMarks,
    negative_marks: parsed.data.negativeMarks,
    instructions,
    publication_status: "unpublished",
    created_by: actor.adminId,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/exams");
  revalidatePath("/admin");
  revalidatePath("/mock-tests");
  return {
    status: "success",
    message: `Examination "${parsed.data.title}" created as Unpublished.`,
  };
}

export async function assignQuestionToExamAction(
  _prev: AdminActionState,
  formData: FormData
): Promise<AdminActionState> {
  const actor = await verifyAdminActor();
  if (!actor.ok) return { status: "error", message: actor.message };

  const parsed = assignExamQuestionSchema.safeParse({
    examId: formData.get("examId"),
    questionId: formData.get("questionId"),
    sectionLabel: formData.get("sectionLabel") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: "Select a valid exam and question." };
  }

  const admin = getClientOrError();
  if (!admin) {
    return { status: "error", message: "Service role client unavailable." };
  }

  const [{ data: question }, { data: existingOrders }] = await Promise.all([
    admin
      .from("questions")
      .select("verification_status")
      .eq("id", parsed.data.questionId)
      .maybeSingle(),
    admin
      .from("exam_questions")
      .select("question_order")
      .eq("exam_id", parsed.data.examId)
      .order("question_order", { ascending: false })
      .limit(1),
  ]);

  if (!question || question.verification_status !== "approved") {
    return {
      status: "error",
      message: "Only approved questions can be assigned to an examination.",
    };
  }

  const nextOrder = (existingOrders?.[0]?.question_order ?? 0) + 1;

  const { error } = await admin.from("exam_questions").insert({
    exam_id: parsed.data.examId,
    question_id: parsed.data.questionId,
    question_order: nextOrder,
    section_label: parsed.data.sectionLabel,
  });

  if (error) return { status: "error", message: error.message };

  revalidatePath("/admin/exams");
  revalidatePath(`/mock-tests/${parsed.data.examId}`);
  return { status: "success", message: `Assigned as Question #${nextOrder}.` };
}

export async function removeQuestionFromExamAction(formData: FormData) {
  const actor = await verifyAdminActor();
  if (!actor.ok) return;

  const examQuestionId = String(formData.get("examQuestionId") ?? "");
  const admin = getClientOrError();
  if (!admin || !examQuestionId) return;

  await admin.from("exam_questions").delete().eq("id", examQuestionId);

  revalidatePath("/admin/exams");
  revalidatePath("/mock-tests");
}

export async function updateExamPublicationAction(formData: FormData) {
  const actor = await verifyAdminActor();
  if (!actor.ok) return;

  const examId = String(formData.get("examId") ?? "");
  const nextStatus = String(formData.get("nextStatus") ?? "") as
    | "unpublished"
    | "published"
    | "archived";

  const admin = getClientOrError();
  if (!admin || !examId) return;

  if (nextStatus === "published") {
    const { count } = await admin
      .from("exam_questions")
      .select("id", { count: "exact", head: true })
      .eq("exam_id", examId);

    if (!count || count === 0) {
      return;
    }
  }

  await admin
    .from("exams")
    .update({ publication_status: nextStatus })
    .eq("id", examId);

  revalidatePath("/admin/exams");
  revalidatePath("/admin");
  revalidatePath("/mock-tests");
  revalidatePath(`/mock-tests/${examId}`);
  revalidatePath("/dashboard");
}

export async function toggleStudentActiveAction(formData: FormData) {
  const actor = await verifyAdminActor();
  if (!actor.ok) return;

  const studentId = String(formData.get("studentId") ?? "");
  const nextActive = formData.get("nextActive") === "true";
  const admin = getClientOrError();
  if (!admin || !studentId || studentId === actor.adminId) return;

  await admin
    .from("profiles")
    .update({ is_active: nextActive })
    .eq("id", studentId)
    .eq("role", "student");

  revalidatePath("/admin/students");
}

