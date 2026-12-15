import { describe, expect, it } from "vitest";
import { buildExamSectionGroups, parseSectionConfigs } from "../sections";

describe("exam section grouping helpers", () => {
  it("parses valid section_configs JSON safely", () => {
    expect(
      parseSectionConfigs([
        { label: "Languages", questionCount: 5, durationMinutes: 10 },
        { label: "General Test", questionCount: 5 },
        { bad: true },
      ])
    ).toEqual([
      { label: "Languages", questionCount: 5, durationMinutes: 10 },
      { label: "General Test", questionCount: 5, durationMinutes: null },
    ]);
    expect(parseSectionConfigs(null)).toEqual([]);
  });

  it("computes per-section start index and palette counts", () => {
    const groups = buildExamSectionGroups(
      [
        {
          questionId: "q1",
          order: 1,
          sectionLabel: "Languages",
          visitStatus: "answered",
        },
        {
          questionId: "q2",
          order: 2,
          sectionLabel: "Languages",
          visitStatus: "answered_and_marked_for_review",
        },
        {
          questionId: "q3",
          order: 3,
          sectionLabel: "Domain Subject",
          visitStatus: "marked_for_review",
        },
        {
          questionId: "q4",
          order: 4,
          sectionLabel: "Domain Subject",
          visitStatus: "not_visited",
        },
      ],
      [
        { label: "Languages", durationMinutes: 5 },
        { label: "Domain Subject", durationMinutes: null },
      ]
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      label: "Languages",
      startIndex: 0,
      questionCount: 2,
      answeredCount: 2,
      markedCount: 1,
      durationMinutes: 5,
    });
    expect(groups[1]).toMatchObject({
      label: "Domain Subject",
      startIndex: 2,
      questionCount: 2,
      answeredCount: 0,
      markedCount: 1,
      notVisitedCount: 1,
      durationMinutes: null,
    });
  });
});

