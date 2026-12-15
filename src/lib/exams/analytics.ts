export interface SnapshotQuestionInput {
  questionId: string;
  order: number;
  sectionLabel: string;
  subjectId: string;
  topicId: string | null;
  topicName: string | null;
  questionText: string;
  isCorrect: boolean | null;
  marksAwarded: number;
  positiveMarks: number;
  timeSpentSeconds: number;
}

export interface SectionSnapshotItem {
  label: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  maxScore: number;
  accuracyPercent: number | null;
  timeSpentSeconds: number;
  avgTimeSeconds: number;
}

export interface TopicSnapshotItem {
  topicId: string;
  subjectId: string;
  topicName: string;
  totalQuestions: number;
  attemptedCount: number;
  correctCount: number;
  incorrectCount: number;
  accuracyPercent: number | null;
  isWeak: boolean;
}

export interface SlowestQuestionItem {
  questionId: string;
  order: number;
  sectionLabel: string;
  topicName: string | null;
  questionPreview: string;
  timeSpentSeconds: number;
  isCorrect: boolean | null;
}

export interface ResultSnapshot {
  version: 1;
  overall: {
    score: number;
    maxScore: number;
    percentage: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    totalQuestions: number;
    attemptedCount: number;
    accuracyPercent: number | null;
    totalTimeSeconds: number;
  };
  sections: SectionSnapshotItem[];
  topics: TopicSnapshotItem[];
  slowestQuestions: SlowestQuestionItem[];
}

export interface PreviousAttemptComparison {
  previousAttemptId: string;
  previousSubmittedAt: string | null;
  previousScore: number;
  previousPercentage: number;
  previousAccuracyPercent: number | null;
  previousTimeSeconds: number;
  scoreDelta: number;
  percentageDelta: number;
  accuracyDelta: number | null;
  timeDeltaSeconds: number;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${String(secs).padStart(2, "0")}s`;
}

/**
 * Computes an immutable analytics snapshot stored on `attempts.result_snapshot`
 * at submission time.
 */
export function buildResultSnapshot(params: {
  items: SnapshotQuestionInput[];
  startedAtIso: string;
  submittedAtIso: string;
}): ResultSnapshot {
  const { items, startedAtIso, submittedAtIso } = params;

  let score = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let summedQuestionSeconds = 0;

  const sectionAcc = new Map<
    string,
    {
      total: number;
      correct: number;
      incorrect: number;
      unanswered: number;
      score: number;
      maxScore: number;
      time: number;
    }
  >();

  const topicAcc = new Map<
    string,
    {
      topicId: string;
      subjectId: string;
      topicName: string;
      total: number;
      correct: number;
      incorrect: number;
    }
  >();

  for (const item of items) {
    score += item.marksAwarded;
    maxScore += Math.max(0, item.positiveMarks);
    const qTime = Math.max(0, Math.round(item.timeSpentSeconds));
    summedQuestionSeconds += qTime;

    if (item.isCorrect === true) correctCount++;
    else if (item.isCorrect === false) incorrectCount++;
    else unansweredCount++;

    const secLabel = item.sectionLabel.trim() || "General";
    const sec = sectionAcc.get(secLabel) ?? {
      total: 0,
      correct: 0,
      incorrect: 0,
      unanswered: 0,
      score: 0,
      maxScore: 0,
      time: 0,
    };
    sec.total++;
    if (item.isCorrect === true) sec.correct++;
    else if (item.isCorrect === false) sec.incorrect++;
    else sec.unanswered++;
    sec.score += item.marksAwarded;
    sec.maxScore += Math.max(0, item.positiveMarks);
    sec.time += qTime;
    sectionAcc.set(secLabel, sec);

    if (item.topicId && item.topicName) {
      const top = topicAcc.get(item.topicId) ?? {
        topicId: item.topicId,
        subjectId: item.subjectId,
        topicName: item.topicName,
        total: 0,
        correct: 0,
        incorrect: 0,
      };
      top.total++;
      if (item.isCorrect === true) top.correct++;
      else if (item.isCorrect === false) top.incorrect++;
      topicAcc.set(item.topicId, top);
    }
  }

  const wallDiffSec = Math.max(
    0,
    Math.round((Date.parse(submittedAtIso) - Date.parse(startedAtIso)) / 1000)
  );
  const totalTimeSeconds =
    Number.isFinite(wallDiffSec) && wallDiffSec > 0
      ? wallDiffSec
      : summedQuestionSeconds;

  const attemptedCount = correctCount + incorrectCount;
  const accuracyPercent =
    attemptedCount > 0 ? roundOne((correctCount / attemptedCount) * 100) : null;
  const percentage =
    maxScore > 0 ? roundOne((roundTwo(score) / roundTwo(maxScore)) * 100) : 0;

  const sections: SectionSnapshotItem[] = Array.from(sectionAcc.entries()).map(
    ([label, s]) => {
      const sAttempted = s.correct + s.incorrect;
      return {
        label,
        totalQuestions: s.total,
        attemptedCount: sAttempted,
        correctCount: s.correct,
        incorrectCount: s.incorrect,
        unansweredCount: s.unanswered,
        score: roundTwo(s.score),
        maxScore: roundTwo(s.maxScore),
        accuracyPercent:
          sAttempted > 0 ? roundOne((s.correct / sAttempted) * 100) : null,
        timeSpentSeconds: s.time,
        avgTimeSeconds: s.total > 0 ? Math.round(s.time / s.total) : 0,
      };
    }
  );

  const topics: TopicSnapshotItem[] = Array.from(topicAcc.values())
    .map((t) => {
      const tAttempted = t.correct + t.incorrect;
      const acc =
        tAttempted > 0 ? roundOne((t.correct / tAttempted) * 100) : null;
      return {
        topicId: t.topicId,
        subjectId: t.subjectId,
        topicName: t.topicName,
        totalQuestions: t.total,
        attemptedCount: tAttempted,
        correctCount: t.correct,
        incorrectCount: t.incorrect,
        accuracyPercent: acc,
        isWeak: acc !== null && acc < 50,
      };
    })
    .sort((a, b) => {
      const aVal = a.accuracyPercent ?? 101;
      const bVal = b.accuracyPercent ?? 101;
      return aVal - bVal;
    });

  const slowestQuestions: SlowestQuestionItem[] = [...items]
    .filter((q) => q.timeSpentSeconds > 0)
    .sort((a, b) => b.timeSpentSeconds - a.timeSpentSeconds)
    .slice(0, 5)
    .map((q) => ({
      questionId: q.questionId,
      order: q.order,
      sectionLabel: q.sectionLabel,
      topicName: q.topicName,
      questionPreview:
        q.questionText.length > 110
          ? `${q.questionText.slice(0, 107).trim()}...`
          : q.questionText,
      timeSpentSeconds: q.timeSpentSeconds,
      isCorrect: q.isCorrect,
    }));

  return {
    version: 1,
    overall: {
      score: roundTwo(score),
      maxScore: roundTwo(maxScore),
      percentage,
      correctCount,
      incorrectCount,
      unansweredCount,
      totalQuestions: items.length,
      attemptedCount,
      accuracyPercent,
      totalTimeSeconds,
    },
    sections,
    topics,
    slowestQuestions,
  };
}

/**
 * Computes percentile and rank strictly when cohortSize >= 30 finalized attempts.
 */
export function computePercentileRank(
  targetScore: number,
  cohortScores: number[]
): { percentile: number | null; rank: number | null; cohortSize: number } {
  const cohortSize = cohortScores.length;
  if (cohortSize < 30) {
    return { percentile: null, rank: null, cohortSize };
  }

  const belowOrEqual = cohortScores.filter((s) => s <= targetScore).length;
  const strictlyAbove = cohortScores.filter((s) => s > targetScore).length;
  return {
    percentile: roundOne((belowOrEqual / cohortSize) * 100),
    rank: strictlyAbove + 1,
    cohortSize,
  };
}

export function computeAttemptComparison(params: {
  current: {
    score: number;
    percentage: number;
    accuracyPercent: number | null;
    totalTimeSeconds: number;
  };
  previous: {
    attemptId: string;
    submittedAt: string | null;
    score: number;
    percentage: number;
    accuracyPercent: number | null;
    totalTimeSeconds: number;
  };
}): PreviousAttemptComparison {
  const { current, previous } = params;
  return {
    previousAttemptId: previous.attemptId,
    previousSubmittedAt: previous.submittedAt,
    previousScore: previous.score,
    previousPercentage: previous.percentage,
    previousAccuracyPercent: previous.accuracyPercent,
    previousTimeSeconds: previous.totalTimeSeconds,
    scoreDelta: roundTwo(current.score - previous.score),
    percentageDelta: roundOne(current.percentage - previous.percentage),
    accuracyDelta:
      current.accuracyPercent !== null && previous.accuracyPercent !== null
        ? roundOne(current.accuracyPercent - previous.accuracyPercent)
        : null,
    timeDeltaSeconds: current.totalTimeSeconds - previous.totalTimeSeconds,
  };
}

