export interface QuestionStatSummary {
  questionId: string;
  questionText: string;
  subjectName: string;
  topicName: string | null;
  verificationStatus: string;
  publicationStatus: string;
  attemptsCount: number;
  answeredCount: number;
  correctCount: number;
  incorrectCount: number;
  pctCorrect: number | null;
  pctIncorrect: number | null;
  avgTimeSeconds: number | null;
  totalReportsCount: number;
  openReportsCount: number;
  flagReasons: string[];
}

export function buildQuestionStatsRows(params: {
  questions: Array<{
    id: string;
    question_text: string;
    subject_id: string;
    topic_id: string | null;
    verification_status: string;
    publication_status: string;
  }>;
  subjects: Array<{ id: string; name: string }>;
  topics: Array<{ id: string; name: string }>;
  responses: Array<{
    question_id: string;
    selected_option: string | null;
    is_correct: boolean | null;
    time_spent_seconds: number | null;
  }>;
  reports: Array<{
    question_id: string;
    status: "open" | "resolved";
  }>;
}): QuestionStatSummary[] {
  const subjectMap = new Map(params.subjects.map((s) => [s.id, s.name]));
  const topicMap = new Map(params.topics.map((t) => [t.id, t.name]));

  const respAgg = new Map<
    string,
    {
      attempts: number;
      answered: number;
      correct: number;
      incorrect: number;
      totalTime: number;
    }
  >();

  for (const r of params.responses) {
    const entry = respAgg.get(r.question_id) ?? {
      attempts: 0,
      answered: 0,
      correct: 0,
      incorrect: 0,
      totalTime: 0,
    };
    entry.attempts += 1;
    if (r.selected_option !== null) {
      entry.answered += 1;
      if (r.is_correct === true) entry.correct += 1;
      else if (r.is_correct === false) entry.incorrect += 1;
    }
    entry.totalTime += Math.max(0, r.time_spent_seconds ?? 0);
    respAgg.set(r.question_id, entry);
  }

  const reportAgg = new Map<string, { total: number; open: number }>();
  for (const rep of params.reports) {
    const entry = reportAgg.get(rep.question_id) ?? { total: 0, open: 0 };
    entry.total += 1;
    if (rep.status === "open") entry.open += 1;
    reportAgg.set(rep.question_id, entry);
  }

  const rows: QuestionStatSummary[] = params.questions.map((q) => {
    const agg = respAgg.get(q.id);
    const reps = reportAgg.get(q.id);
    const attemptsCount = agg?.attempts ?? 0;
    const answeredCount = agg?.answered ?? 0;
    const correctCount = agg?.correct ?? 0;
    const incorrectCount = agg?.incorrect ?? 0;

    const pctCorrect =
      answeredCount > 0
        ? Math.round((correctCount / answeredCount) * 1000) / 10
        : null;
    const pctIncorrect =
      answeredCount > 0
        ? Math.round((incorrectCount / answeredCount) * 1000) / 10
        : null;
    const avgTimeSeconds =
      attemptsCount > 0
        ? Math.round((agg?.totalTime ?? 0) / attemptsCount)
        : null;

    const totalReportsCount = reps?.total ?? 0;
    const openReportsCount = reps?.open ?? 0;

    const flagReasons: string[] = [];
    if (answeredCount > 0 && pctIncorrect !== null && pctIncorrect > 90) {
      flagReasons.push(`>90% incorrect (${pctIncorrect}%)`);
    }
    if (totalReportsCount >= 3) {
      flagReasons.push(`${totalReportsCount} reports`);
    }

    return {
      questionId: q.id,
      questionText: q.question_text,
      subjectName: subjectMap.get(q.subject_id) ?? "General",
      topicName: q.topic_id ? topicMap.get(q.topic_id) ?? null : null,
      verificationStatus: q.verification_status,
      publicationStatus: q.publication_status,
      attemptsCount,
      answeredCount,
      correctCount,
      incorrectCount,
      pctCorrect,
      pctIncorrect,
      avgTimeSeconds,
      totalReportsCount,
      openReportsCount,
      flagReasons,
    };
  });

  // Sort flagged questions first, then highest report count, then most attempts
  rows.sort((a, b) => {
    const flagDiff = (b.flagReasons.length > 0 ? 1 : 0) - (a.flagReasons.length > 0 ? 1 : 0);
    if (flagDiff !== 0) return flagDiff;
    if (b.totalReportsCount !== a.totalReportsCount) {
      return b.totalReportsCount - a.totalReportsCount;
    }
    return b.attemptsCount - a.attemptsCount;
  });

  return rows;
}

