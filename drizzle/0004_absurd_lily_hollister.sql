CREATE TABLE "catch_questions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "catch_questions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"lesson" text NOT NULL,
	"kind" text NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"example" text,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catch_questions_kind" CHECK ("catch_questions"."kind" in ('concept', 'query', 'trap'))
);
--> statement-breakpoint
CREATE TABLE "theory_questions" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "theory_questions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"topic" text NOT NULL,
	"question" text NOT NULL,
	"answer" text NOT NULL,
	"example" text,
	"position" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "catch_questions_question_uq" ON "catch_questions" USING btree (lower("question"));--> statement-breakpoint
CREATE INDEX "catch_questions_order_idx" ON "catch_questions" USING btree ("lesson","position");--> statement-breakpoint
CREATE UNIQUE INDEX "theory_questions_question_uq" ON "theory_questions" USING btree (lower("question"));--> statement-breakpoint
CREATE INDEX "theory_questions_order_idx" ON "theory_questions" USING btree ("topic","position");