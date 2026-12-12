import { Suspense } from "react";
import type { Metadata } from "next";
import { requireAdminSession } from "@/lib/auth/session";
import { loadAdminTaxonomyData } from "@/lib/admin/service";
import { toggleSubjectActiveAction } from "@/lib/admin/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { StatusNotice } from "@/components/ui/status-notice";
import {
  CreateProgramForm,
  CreateSubjectForm,
  CreateTopicForm,
} from "@/components/admin/taxonomy-forms";

export const metadata: Metadata = {
  title: "Manage Subjects & Topics",
};

async function AdminSubjectsContent() {
  const session = await requireAdminSession("/admin/subjects");
  if (!session.configured) return null;

  const data = await loadAdminTaxonomyData();
  if (!data) {
    return (
      <Container>
        <StatusNotice
          title="Service Role Key Missing"
          description="Set SUPABASE_SERVICE_ROLE_KEY in .env.local to manage exam programs, subjects, and topics."
        />
      </Container>
    );
  }

  const programNameMap = new Map(data.programs.map((p) => [p.id, p.code]));
  const subjectNameMap = new Map(data.subjects.map((s) => [s.id, s.name]));

  return (
    <Container className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Manage Programs, Subjects &amp; Topics
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Configure entrance exam programs (NCET, CUET, JEE, NEET), subject
          sections, and chapter-level topics.
        </p>
      </div>

      {data.error ? (
        <StatusNotice title="Database Query Error" description={data.error} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Exam Programs</CardTitle>
            <CardDescription>
              Add top-level entrance examination categories.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateProgramForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create Subject</CardTitle>
            <CardDescription>
              Organize subjects under an active exam program.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateSubjectForm programs={data.programs} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Create Topic</CardTitle>
            <CardDescription>
              Subdivide subjects into chapter-wise practice topics.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateTopicForm subjects={data.subjects} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subjects ({data.subjects.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.subjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No subjects created yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border text-xs uppercase text-subtle-foreground">
                    <tr>
                      <th className="py-2 pr-3">Program</th>
                      <th className="py-2 pr-3">Subject</th>
                      <th className="py-2 pr-3">Category</th>
                      <th className="py-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.subjects.map((subject) => (
                      <tr key={subject.id}>
                        <td className="py-2.5 pr-3 font-mono text-xs">
                          {programNameMap.get(subject.program_id) ?? "—"}
                        </td>
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          {subject.name}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-muted-foreground">
                          {subject.section_category}
                        </td>
                        <td className="py-2.5 text-right">
                          <form action={toggleSubjectActiveAction}>
                            <input
                              type="hidden"
                              name="subjectId"
                              value={subject.id}
                            />
                            <input
                              type="hidden"
                              name="nextActive"
                              value={subject.is_active ? "false" : "true"}
                            />
                            <Button type="submit" variant="outline" size="sm">
                              {subject.is_active ? "Active" : "Inactive"}
                            </Button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Topics ({data.topics.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {data.topics.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No topics created yet.
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {data.topics.map((topic) => (
                  <li
                    key={topic.id}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div>
                      <p className="font-medium text-foreground">{topic.name}</p>
                      <p className="text-xs text-subtle-foreground">
                        {subjectNameMap.get(topic.subject_id) ?? "Subject"}
                      </p>
                    </div>
                    <Badge variant={topic.is_active ? "primary" : "neutral"}>
                      {topic.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}

export default function AdminSubjectsPage() {
  return (
    <Suspense
      fallback={
        <Container>
          <p className="text-sm text-muted-foreground">Loading subjects...</p>
        </Container>
      }
    >
      <AdminSubjectsContent />
    </Suspense>
  );
}
