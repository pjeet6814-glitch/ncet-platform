import Link from "next/link";
import { ArrowRight, Check, FileSpreadsheet } from "lucide-react";
import { examTracks } from "@/config/ncet-structure";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/layout/section-header";

export function ExamTracksSection() {
  return (
    <section id="full-length-exams" className="border-b border-border py-14 sm:py-16">
      <Container>
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeader
            eyebrow="Examination Formats"
            title="Full-length NCET mocks and structured practice modes"
            description="Built around configurable exam parameters so durations, question counts, and marking rules stay aligned with official NCET circulars."
          />
          <Button variant="outline" size="md" asChild className="self-start md:self-auto">
            <Link href="/mock-tests">
              View Test Catalogue
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-3">
          {examTracks.map((track) => (
            <Card key={track.id} className="flex flex-col justify-between">
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="neutral">{track.modeLabel}</Badge>
                    <FileSpreadsheet
                      className="h-4 w-4 text-subtle-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <CardTitle className="mt-2">{track.title}</CardTitle>
                  <CardDescription>{track.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2.5 text-sm text-muted-foreground">
                    {track.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </div>
              <CardFooter className="justify-between bg-surface/60 text-xs text-subtle-foreground">
                <span>{track.availabilityNote}</span>
                <Link
                  href="/mock-tests"
                  className="font-semibold text-primary hover:underline"
                >
                  Catalogue
                </Link>
              </CardFooter>
            </Card>
          ))}
        </div>
      </Container>
    </section>
  );
}

