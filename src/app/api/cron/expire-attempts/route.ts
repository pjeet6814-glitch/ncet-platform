import { NextResponse } from "next/server";
import { sweepExpiredAttempts } from "@/lib/exams/service";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }
  }

  const result = await sweepExpiredAttempts();
  return NextResponse.json(
    { ok: true, checked: result.checked, finalized: result.finalized },
    { status: 200 }
  );
}

