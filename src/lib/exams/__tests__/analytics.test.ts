import { describe, expect, it } from "vitest";
import {
  buildResultSnapshot,
  computeAttemptComparison,
  computePercentileRank,
} from "../analytics";

describe("result snapshot and analytics helpers", () => {
  it("computes overall, section, weak topic (<50%), and slowest 5 questions", () => {
    const snapshot = buildResultSnapshot({
      startedAtIso: "2026-12-15T10:00:00.000Z",
      submittedAtIso: "2026-12-15T10:05:00.000Z",
      items: [
        {
          questionId: "q1",
          order: 1,
          sectionLabel: "Languages",
          subjectId: "s1",
          topicId: "t1",
          topicName: "Grammar",
          questionText: "Q1 text",
          isCorrect: true,
          marksAwarded: 4,
          positiveMarks: 4,
          timeSpentSeconds: 30,
        },
        {
          questionId: "q2",
          order: 2,
          sectionLabel: "Domain Subject",
          subjectId: "s2",
          topicId: "t2",
          topicName: "Kinetics",
          questionText: "Q2 text",
          isCorrect: false,
          marksAwarded: -1,
          positiveMarks: 4,
          timeSpentSeconds: 95,
        },
        {
          questionId: "q3",
          order: 3,
          sectionLabel: "Domain Subject",
          subjectId: "s2",
          topicId: "t2",
          topicName: "Kinetics",
          questionText: "Q3 text",
          isCorrect: false,
          marksAwarded: -1,
          positiveMarks: 4,
          timeSpentSeconds: 60,
        },
        {
          questionId: "q4",
          order: 4,
          sectionLabel: "General Test",
          subjectId: "s3",
          topicId: "t3",
          topicName: "Reasoning",
          questionText: "Q4 text",
          isCorrect: null,
          marksAwarded: 0,
          positiveMarks: 4,
          timeSpentSeconds: 15,
        },
      ],
    });

    expect(snapshot.overall.score).toBe(2);
    expect(snapshot.overall.maxScore).toBe(16);
    expect(snapshot.overall.percentage).toBe(12.5);
    expect(snapshot.overall.accuracyPercent).toBe(33.3);
    expect(snapshot.overall.totalTimeSeconds).toBe(300);

    const kinetics = snapshot.topics.find((t) => t.topicId === "t2");
    expect(kinetics?.accuracyPercent).toBe(0);
    expect(kinetics?.isWeak).toBe(true);

    const grammar = snapshot.topics.find((t) => t.topicId === "t1");
    expect(grammar?.accuracyPercent).toBe(100);
    expect(grammar?.isWeak).toBe(false);

    expect(snapshot.slowestQuestions[0]?.questionId).toBe("q2");
    expect(snapshot.slowestQuestions[1]?.questionId).toBe("q3");
  });

  it("hides percentile below 30 attempts and computes rank/percentile at >= 30", () => {
    const smallCohort = Array.from({ length: 29 }, (_, i) => i * 4);
    expect(computePercentileRank(40, smallCohort)).toEqual({
      percentile: null,
      rank: null,
      cohortSize: 29,
    });

    const largeCohort = Array.from({ length: 30 }, (_, i) => i + 1);
    const stats = computePercentileRank(25, largeCohort);
    expect(stats).toEqual({
      percentile: 83.3,
      rank: 6,
      cohortSize: 30,
    });
  });

  it("computes previous attempt comparison deltas", () => {
    const cmp = computeAttemptComparison({
      current: {
        score: 48,
        percentage: 60,
        accuracyPercent: 75,
        totalTimeSeconds: 900,
      },
      previous: {
        attemptId: "prev-1",
        submittedAt: "2026-12-14T10:00:00.000Z",
        score: 40,
        percentage: 50,
        accuracyPercent: 62.5,
        totalTimeSeconds: 1020,
      },
    });

    expect(cmp.scoreDelta).toBe(8);
    expect(cmp.percentageDelta).toBe(10);
    expect(cmp.accuracyDelta).toBe(12.5);
    expect(cmp.timeDeltaSeconds).toBe(-120);
  });
});

