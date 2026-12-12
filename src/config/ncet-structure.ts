export interface ExamTrackOverview {
  id: string;
  title: string;
  modeLabel: string;
  description: string;
  highlights: string[];
  availabilityNote: string;
}

export interface SubjectPracticeGroup {
  id: string;
  sectionCode: string;
  title: string;
  description: string;
  exampleAreas: string[];
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

/**
 * Examination track overview for public architecture communication.
 * Actual test blueprints (durations, marks, question counts) are stored in
 * PostgreSQL and remain editable by administrators to reflect official NCET updates.
 */
export const examTracks: ExamTrackOverview[] = [
  {
    id: "full-length",
    title: "Full-Length NCET Mock Tests",
    modeLabel: "Complete CBT Simulation",
    description:
      "End-to-end computer-based mock examinations aligned to the NCET (4-Year ITEP) structure with configurable section timing and marking rules.",
    highlights: [
      "Server-enforced countdown timer and auto-submission on expiry",
      "Question navigation palette with Mark for Review and Save & Next",
      "Post-submission score breakdown with detailed answer explanations",
    ],
    availabilityNote: "Test catalogue connects in Stage 2/3",
  },
  {
    id: "subject-wise",
    title: "Subject-Wise Practice Tests",
    modeLabel: "Focused Section Drills",
    description:
      "Targeted timed tests for individual NCET sections—Languages, Domain Subjects, Teaching Aptitude, and General Test—for structured preparation.",
    highlights: [
      "Isolate weak sections without sitting a full-length paper",
      "Server-side evaluation with positive and negative marking support",
      "Topic tagging to track accuracy across individual syllabus areas",
    ],
    availabilityNote: "Test catalogue connects in Stage 2/3",
  },
  {
    id: "chapter-wise",
    title: "Chapter-Wise Practice Architecture",
    modeLabel: "Granular Topic Mastery",
    description:
      "Built on a subject-and-topic relational schema so chapter-level practice sets and additional exams (CUET, JEE, NEET) can be added cleanly.",
    highlights: [
      "Structured subject -> topic -> question hierarchy",
      "Draft, verification, and approval workflow before question publication",
      "Extensible exam-engine design independent of NCET-only rules",
    ],
    availabilityNote: "Schema ready · Content added in later stages",
  },
];

/**
 * High-level NCET subject categories (Languages, Domain Subjects, Teaching Aptitude,
 * General Test). Deliberately avoids inventing unverified question counts or cutoffs.
 */
export const ncetSubjectGroups: SubjectPracticeGroup[] = [
  {
    id: "languages",
    sectionCode: "Section 1",
    title: "Languages",
    description:
      "Reading comprehension, vocabulary, grammar, and verbal reasoning practice configured per language paper.",
    exampleAreas: ["English", "Hindi", "Regional & Other Languages"],
  },
  {
    id: "domain-subjects",
    sectionCode: "Section 2",
    title: "Domain-Specific Subjects",
    description:
      "Class XII NCERT-aligned domain subjects across Humanities, Sciences, and Commerce streams.",
    exampleAreas: [
      "Mathematics",
      "Physics & Chemistry",
      "Biology",
      "History, Political Science & Economics",
      "Accountancy & Business Studies",
    ],
  },
  {
    id: "teaching-aptitude",
    sectionCode: "Section 3",
    title: "Teaching Aptitude",
    description:
      "Pedagogical awareness, classroom situations, learner psychology, and foundational educational reasoning.",
    exampleAreas: [
      "Learner-Centred Pedagogy",
      "Classroom Communication",
      "Assessment & Inclusive Education",
    ],
  },
  {
    id: "general-test",
    sectionCode: "Section 4",
    title: "General Test",
    description:
      "General knowledge, current affairs, quantitative reasoning, logical thinking, and numerical ability.",
    exampleAreas: [
      "General Awareness",
      "Logical & Analytical Reasoning",
      "Quantitative Aptitude",
    ],
  },
];

export const platformFaqs: FaqItem[] = [
  {
    id: "what-is-ncet",
    question: "Who is this platform built for?",
    answer:
      "This platform is being built specifically for students preparing for the National Common Entrance Test (NCET) for admission to the 4-Year Integrated Teacher Education Programme (ITEP). The underlying exam engine is also designed to support CUET, JEE, and NEET in future releases.",
  },
  {
    id: "is-it-free",
    question: "Will the mock tests be free to access?",
    answer:
      "Yes. At launch, the NCET mock examination platform will be free for students. Structured paid test series may be introduced in a future version after the core platform is stable.",
  },
  {
    id: "how-timer-works",
    question: "How does the examination timer and auto-save work?",
    answer:
      "Exam sessions will run against a server-generated deadline rather than relying solely on a browser timer. Student responses are persisted as you progress, so refreshing the page does not erase saved answers, and expired attempts are submitted automatically and evaluated on the server.",
  },
  {
    id: "question-quality",
    question: "How are questions reviewed before appearing in a test?",
    answer:
      "Every question passes through a structured admin workflow with draft, verification, and approval statuses before publication. Correct answers are never sent to the browser before an attempt is submitted.",
  },
  {
    id: "mobile-support",
    question: "Can I take mock tests on a smartphone?",
    answer:
      "Yes. All interfaces—including the public catalogue, dashboard, and computer-based exam workspace—are designed mobile-first with clean typography, touch-friendly controls, and responsive question navigation palettes.",
  },
];

