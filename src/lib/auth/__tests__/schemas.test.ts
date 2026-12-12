import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/auth/schemas";

describe("loginSchema", () => {
  it("accepts valid email and password", () => {
    const result = loginSchema.safeParse({
      email: "aspirant@example.com",
      password: "securePassword123",
    });
    expect(result.success).toBe(true);
  });

  it("rejects malformed email or short password", () => {
    const result = loginSchema.safeParse({
      email: "not-an-email",
      password: "123",
    });
    expect(result.success).toBe(false);
  });
});

describe("registerSchema", () => {
  it("accepts matching passwords and valid fields", () => {
    const result = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "strongPassword1",
      confirmPassword: "strongPassword1",
      targetExamCode: "NCET",
    });
    expect(result.success).toBe(true);
  });

  it("rejects mismatched confirmation password", () => {
    const result = registerSchema.safeParse({
      fullName: "Aarav Sharma",
      email: "aarav@example.com",
      password: "strongPassword1",
      confirmPassword: "differentPassword",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toContain("confirmPassword");
    }
  });
});

