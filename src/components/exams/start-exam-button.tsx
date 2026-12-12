"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface StartExamButtonProps {
  examId: string;
  disabled?: boolean;
}

export function StartExamButton({
  examId,
  disabled = false,
}: StartExamButtonProps) {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleStart() {
    setIsStarting(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/exams/${examId}/start`, {
        method: "POST",
      });
      const data = (await response.json()) as {
        attemptId?: string;
        error?: string;
      };

      if (!response.ok || !data.attemptId) {
        setErrorMessage(
          data.error ?? "Unable to start examination. Please try again."
        );
        setIsStarting(false);
        return;
      }

      router.push(`/exam/${data.attemptId}`);
    } catch {
      setErrorMessage("Network error while starting examination. Please retry.");
      setIsStarting(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button
        type="button"
        variant="primary"
        size="lg"
        onClick={handleStart}
        disabled={disabled || isStarting}
      >
        {isStarting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Starting Examination...
          </>
        ) : (
          <>
            Start Mock Test
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </>
        )}
      </Button>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      ) : null}
    </div>
  );
}

