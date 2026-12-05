import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export type SubtopicSlug =
  | "analogies"
  | "sentence_completion"
  | "logic_inference"
  | "reading_comprehension"
  | "algebra"
  | "geometry"
  | "word_problems"
  | "chart_inference"
  | "arithmetic_properties"
  | "essay";

export type ExamDomain = "verbal" | "quantitative";
export type DifficultyTier = "easy" | "medium" | "hard";
export type AutoDiagnosis = "blunder" | "time_sink" | "time_squeeze" | "gap" | "solid";

export interface EssayFeedbackJson {
  contentSummary: string;
  languageSummary: string;
  strengths: string[];
  improvements: string[];
  recommendedLessonId?: string;
}

export interface LessonContentJson {
  coreIdea: string;
  niteTrap: string;
  workedExample: {
    promptHe: string;
    solutionStepsHe: string[];
    answerHe: string;
  };
  guidedPractice: Array<{
    promptHe: string;
    options: [string, string, string, string];
    correctOption: 1 | 2 | 3 | 4;
    hintHe: string;
    explanationHe: string;
  }>;
  lockInTest: Array<{
    promptHe: string;
    options: [string, string, string, string];
    correctOption: 1 | 2 | 3 | 4;
  }>;
}

export const niteExams = pgTable("nite_exams", {
  id: text("id").primaryKey(),
  titleHe: text("title_he").notNull(),
  term: text("term").notNull(),
  year: integer("year").notNull(),
  pdfUrl: text("pdf_url").notNull(),
  totalPages: integer("total_pages").notNull(),
  ingestionStatus: text("ingestion_status").notNull().default("pilot"), // pilot | partial | verified
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const conversionTables = pgTable(
  "conversion_tables",
  {
    id: serial("id").primaryKey(),
    examId: text("exam_id")
      .notNull()
      .references(() => niteExams.id, { onDelete: "cascade" }),
    domain: text("domain").notNull(), // verbal | quantitative | general
    rawScore: integer("raw_score").notNull(),
    scaledScore: integer("scaled_score").notNull(),
  },
  (table) => [
    uniqueIndex("conversion_exam_domain_raw_idx").on(
      table.examId,
      table.domain,
      table.rawScore,
    ),
  ],
);

export const questionAssets = pgTable("question_assets", {
  id: text("id").primaryKey(),
  examId: text("exam_id")
    .notNull()
    .references(() => niteExams.id, { onDelete: "cascade" }),
  mimeType: text("mime_type").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  dataBase64: text("data_base64").notNull(),
  pageNumber: integer("page_number").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const questionClusters = pgTable("question_clusters", {
  id: text("id").primaryKey(),
  examId: text("exam_id")
    .notNull()
    .references(() => niteExams.id, { onDelete: "cascade" }),
  domain: text("domain").notNull(), // verbal | quantitative
  clusterType: text("cluster_type").notNull(), // reading_passage | chart_inference
  chapterNumber: integer("chapter_number").notNull(),
  pageNumber: integer("page_number").notNull(),
  titleHe: text("title_he").notNull(),
  bodyHe: text("body_he").notNull(),
  assetId: text("asset_id").references(() => questionAssets.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const questions = pgTable("questions", {
  id: text("id").primaryKey(),
  examId: text("exam_id")
    .notNull()
    .references(() => niteExams.id, { onDelete: "cascade" }),
  clusterId: text("cluster_id").references(() => questionClusters.id, {
    onDelete: "set null",
  }),
  domain: text("domain").notNull(), // verbal | quantitative
  subtopic: text("subtopic").$type<SubtopicSlug>().notNull(),
  chapterNumber: integer("chapter_number").notNull(),
  questionNumber: integer("question_number").notNull(),
  pageNumber: integer("page_number").notNull(),
  difficultyTier: text("difficulty_tier").$type<DifficultyTier>().notNull(),
  stemHe: text("stem_he").notNull(),
  optionsJson: jsonb("options_json").$type<[string, string, string, string] | null>(),
  correctOption: integer("correct_option"),
  assetId: text("asset_id").references(() => questionAssets.id, { onDelete: "set null" }),
  qaVerified: boolean("qa_verified").notNull().default(false),
  qaNotes: text("qa_notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const studyLessons = pgTable("study_lessons", {
  id: text("id").primaryKey(),
  domain: text("domain").notNull(), // verbal | quantitative | writing
  subtopic: text("subtopic").$type<SubtopicSlug>().notNull(),
  titleHe: text("title_he").notNull(),
  estimatedMinutes: integer("estimated_minutes").notNull().default(5),
  sortOrder: integer("sort_order").notNull().default(0),
  contentJson: jsonb("content_json").$type<LessonContentJson>().notNull(),
  qaVerified: boolean("qa_verified").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const testSessions = pgTable("test_sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  mode: text("mode").notNull(), // simulation | targeted_drill
  configJson: jsonb("config_json").$type<Record<string, unknown>>().notNull(),
  status: text("status").notNull().default("in_progress"), // in_progress | completed | abandoned
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  estimatedTotalScore: integer("estimated_total_score"),
  verbalScaled: integer("verbal_scaled"),
  quantScaled: integer("quant_scaled"),
  essayScaled: integer("essay_scaled"),
});

export const sessionAnswers = pgTable("session_answers", {
  id: serial("id").primaryKey(),
  sessionId: text("session_id")
    .notNull()
    .references(() => testSessions.id, { onDelete: "cascade" }),
  questionId: text("question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  sectionIndex: integer("section_index").notNull(),
  orderInSection: integer("order_in_section").notNull(),
  selectedOption: integer("selected_option"),
  isCorrect: boolean("is_correct"),
  timeSpentMs: integer("time_spent_ms").notNull().default(0),
  answerChanges: integer("answer_changes").notNull().default(0),
  flagged: boolean("flagged").notNull().default(false),
  autoDiagnosis: text("auto_diagnosis").$type<AutoDiagnosis>(),
  userNote: text("user_note"),
});

export const essaySubmissions = pgTable("essay_submissions", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").references(() => testSessions.id, {
    onDelete: "set null",
  }),
  userId: text("user_id").notNull(),
  promptQuestionId: text("prompt_question_id")
    .notNull()
    .references(() => questions.id, { onDelete: "cascade" }),
  essayText: text("essay_text").notNull(),
  wordCount: integer("word_count").notNull(),
  timeSpentMs: integer("time_spent_ms").notNull().default(0),
  contentScore: integer("content_score"),
  languageScore: integer("language_score"),
  scaledScore: integer("scaled_score"),
  feedbackJson: jsonb("feedback_json").$type<EssayFeedbackJson>(),
  modelUsed: text("model_used"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const lessonProgress = pgTable(
  "lesson_progress",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id").notNull(),
    lessonId: text("lesson_id")
      .notNull()
      .references(() => studyLessons.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("not_started"), // not_started | in_progress | locked_in
    lockInScore: integer("lock_in_score"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("lesson_progress_user_lesson_idx").on(table.userId, table.lessonId),
  ],
);
