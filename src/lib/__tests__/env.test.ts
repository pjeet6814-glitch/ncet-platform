import { afterEach, describe, expect, it } from "vitest";
import {
  getAppOrigin,
  getSupabaseAdminEnv,
  getSupabasePublicEnv,
  isSupabaseConfigured,
} from "@/lib/env";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("Supabase environment validation", () => {
  it("returns null when public env vars are unset", () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    expect(getSupabasePublicEnv()).toBeNull();
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("returns validated public env when valid URL and anon key exist", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-value";

    expect(getSupabasePublicEnv()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key-value",
    });
    expect(isSupabaseConfigured()).toBe(true);
  });

  it("requires service role key for admin env", () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-value";
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;

    expect(getSupabaseAdminEnv()).toBeNull();

    process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-secret";
    expect(getSupabaseAdminEnv()?.serviceRoleKey).toBe("service-role-secret");
  });

  it("falls back safely when NEXT_PUBLIC_APP_URL is invalid", () => {
    process.env.NEXT_PUBLIC_APP_URL = "not a url";
    expect(getAppOrigin("https://ncet.example.com")).toBe(
      "https://ncet.example.com"
    );
  });
});

