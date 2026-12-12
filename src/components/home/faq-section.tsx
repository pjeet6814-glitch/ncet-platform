import { ChevronDown } from "lucide-react";
import { platformFaqs } from "@/config/ncet-structure";
import { Container } from "@/components/layout/container";
import { SectionHeader } from "@/components/layout/section-header";

export function FaqSection() {
  return (
    <section id="faq" className="py-14 sm:py-16">
      <Container>
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeader
              eyebrow="Frequently Asked Questions"
              title="Clear answers on how the platform works"
              description="Key details about NCET coverage, examination mechanics, pricing at launch, and mobile support."
            />
          </div>

          <div className="space-y-3 lg:col-span-7">
            {platformFaqs.map((item) => (
              <details
                key={item.id}
                className="group rounded-lg border border-border bg-background px-5 py-4 open:bg-surface/60"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-foreground sm:text-base [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 border-t border-border/80 pt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

