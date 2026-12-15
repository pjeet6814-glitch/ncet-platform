import { describe, expect, it } from "vitest";
import {
  isAdminRoutePath,
  isProtectedRoutePath,
  sanitizeNextPath,
} from "@/lib/auth/redirects";

describe("isProtectedRoutePath", () => {
  it("matches student, practice, bookmarks, exam, results, and admin routes", () => {
    expect(isProtectedRoutePath("/dashboard")).toBe(true);
    expect(isProtectedRoutePath("/practice")).toBe(true);
    expect(isProtectedRoutePath("/bookmarks")).toBe(true);
    expect(isProtectedRoutePath("/exam/abc-123")).toBe(true);
    expect(isProtectedRoutePath("/results/abc-123")).toBe(true);
    expect(isProtectedRoutePath("/admin")).toBe(true);
    expect(isProtectedRoutePath("/admin/questions")).toBe(true);
  });

  it("does not match public routes or lookalike prefixes", () => {
    expect(isProtectedRoutePath("/")).toBe(false);
    expect(isProtectedRoutePath("/mock-tests")).toBe(false);
    expect(isProtectedRoutePath("/login")).toBe(false);
    expect(isProtectedRoutePath("/dashboard-info")).toBe(false);
    expect(isProtectedRoutePath("/administrator")).toBe(false);
  });
});

describe("isAdminRoutePath", () => {
  it("matches /admin and nested admin routes only", () => {
    expect(isAdminRoutePath("/admin")).toBe(true);
    expect(isAdminRoutePath("/admin/students")).toBe(true);
    expect(isAdminRoutePath("/dashboard")).toBe(false);
    expect(isAdminRoutePath("/admin-help")).toBe(false);
  });
});

describe("sanitizeNextPath", () => {
  it("allows safe relative application paths", () => {
    expect(sanitizeNextPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeNextPath("/admin/questions?page=2")).toBe(
      "/admin/questions?page=2"
    );
  });

  it("blocks open redirects and malformed paths", () => {
    expect(sanitizeNextPath(undefined)).toBe("/dashboard");
    expect(sanitizeNextPath("")).toBe("/dashboard");
    expect(sanitizeNextPath("https://evil.example/phish")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/dashboard\r\nSet-Cookie: a=b")).toBe("/dashboard");
  });
});

