const PROTECTED_PREFIXES = [
  "/dashboard",
  "/practice",
  "/bookmarks",
  "/exam",
  "/results",
  "/admin",
];
const ADMIN_PREFIXES = ["/admin"];

export function isProtectedRoutePath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function isAdminRoutePath(pathname: string): boolean {
  return ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

/**
 * Sanitizes redirect targets to prevent open-redirect vulnerabilities.
 * Only permits same-origin relative paths starting with a single `/`.
 */
export function sanitizeNextPath(
  rawPath: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!rawPath) {
    return fallback;
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }

  // Reject protocol-like strings or control characters
  if (/[\r\n\t]/.test(trimmed)) {
    return fallback;
  }

  return trimmed;
}

