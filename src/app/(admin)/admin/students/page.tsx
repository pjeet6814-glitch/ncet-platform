import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdminSession } from "@/lib/auth/session";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { toggleStudentActiveAction } from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";

export const metadata: Metadata = {
  title: "Manage Students",
};

async function AdminStudentsContent() {
  const session = await requireAdminSession("/admin/students");
  if (!session.configured) return null;

  const admin = createAdminSupabaseClient();
  if (!admin) {
    return (
      <Container>
        <StatusNotice
          title="Service Role Key Missing"
          description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to manage student accounts."
        />
      </Container>
    );
  }

  const [{ data: students, error }, { data: attempts }] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, email, target_exam_code, is_active, created_at")
      .eq("role", "student")
      .order("created_at", { ascending: false })
      .limit(100),
    admin.from("attempts").select("student_id"),
  ]);

  const attemptCountMap = new Map<string, number>();
  for (const attempt of attempts ?? []) {
    attemptCountMap.set(
      attempt.student_id,
      (attemptCountMap.get(attempt.student_id) ?? 0) + 1
    );
  }

  return (
    <Container className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Registered Students
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Authenticated student profiles and real attempt counts stored in
          PostgreSQL.
        </p>
      </div>

      {error ? (
        <StatusNotice title="Unable to fetch students" description={error.message} />
      ) : null}

      {!students || students.length === 0 ? (
        <StatusNotice
          title="No registered students yet"
          description="Student accounts will appear here automatically after users register through /register."
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-background">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface text-xs uppercase text-subtle-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Email</th>
                <th className="px-4 py-3 font-semibold">Target</th>
                <th className="px-4 py-3 font-semibold">Attempts</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 text-right font-semibold">Access</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((student) => (
                <tr key={student.id}>
                  <td className="px-4 py-3 font-medium text-foreground">
                    {student.full_name || "Unnamed Student"}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {student.email}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {student.target_exam_code}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">
                    {attemptCountMap.get(student.id) ?? 0}
                  </td>
                  <td className="px-4 py-3 text-xs text-subtle-foreground">
                    {new Date(student.created_at).toLocaleDateString("en-IN")}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <form action={toggleStudentActiveAction}>
                      <input type="hidden" name="studentId" value={student.id} />
                      <input
                        type="hidden"
                        name="nextActive"
                        value={student.is_active ? "false" : "true"}
                      />
                      <Button type="submit" variant="outline" size="sm">
                        {student.is_active ? "Active" : "Disabled"}
                      </Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Container>
  );
}

export default function AdminStudentsPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <p className="text-sm text-muted-foreground">Loading students...</p>
        </Container>
      }
    >
      <AdminStudentsContent />
    </Suspense>
  );
}
