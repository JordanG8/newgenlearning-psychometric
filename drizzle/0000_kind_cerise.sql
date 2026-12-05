CREATE TABLE "conversion_tables" (
	"id" serial PRIMARY KEY NOT NULL,
	"exam_id" text NOT NULL,
	"domain" text NOT NULL,
	"raw_score" integer NOT NULL,
	"scaled_score" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "essay_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"session_id" text,
	"user_id" text NOT NULL,
	"prompt_question_id" text NOT NULL,
	"essay_text" text NOT NULL,
	"word_count" integer NOT NULL,
	"time_spent_ms" integer DEFAULT 0 NOT NULL,
	"content_score" integer,
	"language_score" integer,
	"scaled_score" integer,
	"feedback_json" jsonb,
	"model_used" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lesson_progress" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"status" text DEFAULT 'not_started' NOT NULL,
	"lock_in_score" integer,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "nite_exams" (
	"id" text PRIMARY KEY NOT NULL,
	"title_he" text NOT NULL,
	"term" text NOT NULL,
	"year" integer NOT NULL,
	"pdf_url" text NOT NULL,
	"total_pages" integer NOT NULL,
	"ingestion_status" text DEFAULT 'pilot' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_assets" (
	"id" text PRIMARY KEY NOT NULL,
	"exam_id" text NOT NULL,
	"mime_type" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"data_base64" text NOT NULL,
	"page_number" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "question_clusters" (
	"id" text PRIMARY KEY NOT NULL,
	"exam_id" text NOT NULL,
	"domain" text NOT NULL,
	"cluster_type" text NOT NULL,
	"chapter_number" integer NOT NULL,
	"page_number" integer NOT NULL,
	"title_he" text NOT NULL,
	"body_he" text NOT NULL,
	"asset_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "questions" (
	"id" text PRIMARY KEY NOT NULL,
	"exam_id" text NOT NULL,
	"cluster_id" text,
	"domain" text NOT NULL,
	"subtopic" text NOT NULL,
	"chapter_number" integer NOT NULL,
	"question_number" integer NOT NULL,
	"page_number" integer NOT NULL,
	"difficulty_tier" text NOT NULL,
	"stem_he" text NOT NULL,
	"options_json" jsonb,
	"correct_option" integer,
	"asset_id" text,
	"qa_verified" boolean DEFAULT false NOT NULL,
	"qa_notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "session_answers" (
	"id" serial PRIMARY KEY NOT NULL,
	"session_id" text NOT NULL,
	"question_id" text NOT NULL,
	"section_index" integer NOT NULL,
	"order_in_section" integer NOT NULL,
	"selected_option" integer,
	"is_correct" boolean,
	"time_spent_ms" integer DEFAULT 0 NOT NULL,
	"answer_changes" integer DEFAULT 0 NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"auto_diagnosis" text,
	"user_note" text
);
--> statement-breakpoint
CREATE TABLE "study_lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"domain" text NOT NULL,
	"subtopic" text NOT NULL,
	"title_he" text NOT NULL,
	"estimated_minutes" integer DEFAULT 5 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"content_json" jsonb NOT NULL,
	"qa_verified" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "test_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"mode" text NOT NULL,
	"config_json" jsonb NOT NULL,
	"status" text DEFAULT 'in_progress' NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"estimated_total_score" integer,
	"verbal_scaled" integer,
	"quant_scaled" integer,
	"essay_scaled" integer
);
--> statement-breakpoint
ALTER TABLE "conversion_tables" ADD CONSTRAINT "conversion_tables_exam_id_nite_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."nite_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "essay_submissions" ADD CONSTRAINT "essay_submissions_session_id_test_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."test_sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "essay_submissions" ADD CONSTRAINT "essay_submissions_prompt_question_id_questions_id_fk" FOREIGN KEY ("prompt_question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_study_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "public"."study_lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_assets" ADD CONSTRAINT "question_assets_exam_id_nite_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."nite_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_clusters" ADD CONSTRAINT "question_clusters_exam_id_nite_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."nite_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "question_clusters" ADD CONSTRAINT "question_clusters_asset_id_question_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."question_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_exam_id_nite_exams_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."nite_exams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_cluster_id_question_clusters_id_fk" FOREIGN KEY ("cluster_id") REFERENCES "public"."question_clusters"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "questions" ADD CONSTRAINT "questions_asset_id_question_assets_id_fk" FOREIGN KEY ("asset_id") REFERENCES "public"."question_assets"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_answers" ADD CONSTRAINT "session_answers_session_id_test_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."test_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_answers" ADD CONSTRAINT "session_answers_question_id_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "public"."questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "conversion_exam_domain_raw_idx" ON "conversion_tables" USING btree ("exam_id","domain","raw_score");--> statement-breakpoint
CREATE UNIQUE INDEX "lesson_progress_user_lesson_idx" ON "lesson_progress" USING btree ("user_id","lesson_id");