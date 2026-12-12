import { NextResponse } from "next/server";
import { getSupabaseAdminEnv, isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      supabasePublicConfigured: isSupabaseConfigured(),
      supabaseAdminConfigured: getSupabaseAdminEnv() !== null,
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}

