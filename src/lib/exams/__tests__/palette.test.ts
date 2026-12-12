import { describe, expect, it } from "vitest";
import {
  deriveQuestionVisitStatus,
  formatCountdown,
  getRemainingMsFromDeadline,
  summarizePaletteStatuses,
} from "@/lib/exams/palette";

describe("deriveQuestionVisitStatus", () => {
  it("returns all 5 expected CBT question states", () => {
    expect(
      deriveQuestionVisitStatus({
        visited: false,
        selectedOption: null,
        isMarkedForReview: false,
      })
    ).toBe("not_visited");

    expect(
      deriveQuestionVisitStatus({
        visited: true,
        selectedOption: null,
        isMarkedForReview: false,
      })
    ).toBe("not_answered");

    expect(
      deriveQuestionVisitStatus({
        visited: true,
        selectedOption: "B",
        isMarkedForReview: false,
      })
    ).toBe("answered");

    expect(
      deriveQuestionVisitStatus({
        visited: true,
        selectedOption: null,
        isMarkedForReview: true,
      })
    ).toBe("marked_for_review");

    expect(
      deriveQuestionVisitStatus({
        visited: true,
        selectedOption: "C",
        isMarkedForReview: true,
      })
    ).toBe("answered_and_marked_for_review");
  });
});

describe("summarizePaletteStatuses", () => {
  it("counts each palette state accurately", () => {
    const counts = summarizePaletteStatuses([
      "not_visited",
      "not_answered",
      "answered",
      "answered",
      "marked_for_review",
      "answered_and_marked_for_review",
    ]);

    expect(counts).toEqual({
      not_visited: 1,
      not_answered: 1,
      answered: 2,
      marked_for_review: 1,
      answered_and_marked_for_review: 1,
    });
  });
});

describe("timer helpers", () => {
  it("calculates remaining ms using server clock offset and clamps at zero", () => {
    const deadline = "2026-12-11T12:00:00.000Z";
    const clientNow = Date.parse("2026-12-11T11:55:00.000Z");

    expect(getRemainingMsFromDeadline(deadline, clientNow, 0)).toBe(300_000);
    // Client clock 1 minute behind server => 4 minutes left
    expect(getRemainingMsFromDeadline(deadline, clientNow, 60_000)).toBe(
      240_000
    );
    // Past deadline => 0
    expect(getRemainingMsFromDeadline(deadline, clientNow, 600_000)).toBe(0);
  });

  it("formats countdown to HH:MM:SS", () => {
    expect(formatCountdown(0)).toBe("00:00:00");
    expect(formatCountdown(59_100)).toBe("00:01:00");
    expect(formatCountdown(3_661_000)).toBe("01:01:01");
  });
});

