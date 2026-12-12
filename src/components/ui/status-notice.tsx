import * as React from "react";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatusNoticeProps {
  title: string;
  description: string;
  className?: string;
}

/**
 * Displays an honest, clear notice for unimplemented stages or empty states.
 */
export function StatusNotice({
  title,
  description,
  className,
}: StatusNoticeProps) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border bg-surface p-4 text-sm",
        className
      )}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}

