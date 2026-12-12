import { getCurrentSession } from "@/lib/auth/session";
import { SiteHeader } from "@/components/layout/site-header";

export async function SiteHeaderServer() {
  const session = await getCurrentSession();
  return (
    <SiteHeader
      authState={{
        isAuthenticated: Boolean(session.user),
        role: session.profile?.role ?? null,
      }}
    />
  );
}

