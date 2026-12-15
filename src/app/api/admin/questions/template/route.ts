import { NextResponse } from "next/server";
import { verifyAdminActor } from "@/lib/admin/service";
import {
  buildBulkCsvTemplate,
  buildBulkXlsxTemplate,
} from "@/lib/admin/bulk-spreadsheet";

export async function GET(request: Request) {
  const actor = await verifyAdminActor();
  if (!actor.ok) {
    return NextResponse.json({ error: actor.message }, { status: 403 });
  }

  const url = new URL(request.url);
  const format = url.searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

  if (format === "xlsx") {
    const buffer = await buildBulkXlsxTemplate();
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="ncet-question-upload-template.xlsx"',
      },
    });
  }

  const csv = buildBulkCsvTemplate();
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="ncet-question-upload-template.csv"',
    },
  });
}

