import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyAdminActor } from "@/lib/admin/service";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { loadBulkValidationCatalog } from "@/lib/admin/bulk-catalog";
import {
  mapMatrixToBulkRows,
  parseCsvMatrix,
  parseXlsxToBulkRows,
  validateBulkRows,
  type BulkRawRowInput,
} from "@/lib/admin/bulk-spreadsheet";

const rawRowSchema = z.object({
  rowNumber: z.number().int().min(1),
  skip: z.boolean().optional(),
  exam: z.string().default(""),
  section: z.string().default(""),
  subject: z.string().default(""),
  topic: z.string().default(""),
  difficulty: z.string().default("medium"),
  question_text_en: z.string().default(""),
  question_text_hi: z.string().default(""),
  option_a: z.string().default(""),
  option_b: z.string().default(""),
  option_c: z.string().default(""),
  option_d: z.string().default(""),
  option_a_hi: z.string().default(""),
  option_b_hi: z.string().default(""),
  option_c_hi: z.string().default(""),
  option_d_hi: z.string().default(""),
  correct_option: z.string().default(""),
  explanation: z.string().default(""),
  marks: z.string().default(""),
  negative_marks: z.string().default(""),
  image_url: z.string().default(""),
});

export async function POST(request: Request) {
  const actor = await verifyAdminActor();
  if (!actor.ok) {
    return NextResponse.json(
      { error: actor.message },
      { status: actor.message.includes("Authentication") ? 401 : 403 }
    );
  }

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return NextResponse.json(
      { error: "Server database credentials are not configured." },
      { status: 503 }
    );
  }

  let rawRows: BulkRawRowInput[] = [];
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Upload a .csv or .xlsx file." },
        { status: 400 }
      );
    }

    const lowerName = file.name.toLowerCase();
    if (lowerName.endsWith(".xlsx")) {
      const buffer = await file.arrayBuffer();
      rawRows = await parseXlsxToBulkRows(buffer);
    } else if (lowerName.endsWith(".csv")) {
      const text = await file.text();
      rawRows = mapMatrixToBulkRows(parseCsvMatrix(text));
    } else {
      return NextResponse.json(
        { error: "Only .csv and .xlsx files are supported." },
        { status: 400 }
      );
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON payload." },
        { status: 400 }
      );
    }

    const parsed = z
      .object({ rows: z.array(rawRowSchema).max(500) })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid rows array for re-validation." },
        { status: 400 }
      );
    }
    rawRows = parsed.data.rows;
  }

  if (rawRows.length === 0) {
    return NextResponse.json(
      { error: "No data rows were found in the uploaded file." },
      { status: 400 }
    );
  }

  if (rawRows.length > 500) {
    return NextResponse.json(
      { error: "Limit bulk uploads to at most 500 questions per file." },
      { status: 400 }
    );
  }

  const catalogResult = await loadBulkValidationCatalog(admin);
  if (!catalogResult.ok) {
    return NextResponse.json(
      { error: catalogResult.message },
      { status: 500 }
    );
  }

  const validated = validateBulkRows(rawRows, catalogResult.catalog);
  return NextResponse.json({ rows: validated });
}

