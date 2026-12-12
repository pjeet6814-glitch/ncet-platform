import { Suspense } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteHeaderServer } from "@/components/layout/site-header-server";
import { SiteFooter } from "@/components/layout/site-footer";

export default function StudentLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-screen flex-col bg-surface/40">
      <Suspense fallback={<SiteHeader />}>
        <SiteHeaderServer />
      </Suspense>
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

