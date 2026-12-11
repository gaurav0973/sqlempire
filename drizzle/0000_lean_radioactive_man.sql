CREATE TABLE "lesson_task_progress" (
	"user_id" text NOT NULL,
	"lesson_slug" text NOT NULL,
	"task_index" smallint NOT NULL,
	"completed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_task_progress_user_id_lesson_slug_task_index_pk" PRIMARY KEY("user_id","lesson_slug","task_index"),
	CONSTRAINT "lesson_task_progress_index_range" CHECK ("lesson_task_progress"."task_index" between 0 and 49)
);
--> statement-breakpoint
CREATE TABLE "problem_progress" (
	"user_id" text NOT NULL,
	"problem_slug" text NOT NULL,
	"solved" boolean DEFAULT false NOT NULL,
	"solved_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"hints_used" smallint DEFAULT 0 NOT NULL,
	"last_query" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "problem_progress_user_id_problem_slug_pk" PRIMARY KEY("user_id","problem_slug"),
	CONSTRAINT "problem_progress_hints_range" CHECK ("problem_progress"."hints_used" between 0 and 3),
	CONSTRAINT "problem_progress_attempts_range" CHECK ("problem_progress"."attempts" >= 0),
	CONSTRAINT "problem_progress_query_length" CHECK ("problem_progress"."last_query" is null or char_length("problem_progress"."last_query") <= 10000)
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lesson_task_progress" ADD CONSTRAINT "lesson_task_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "problem_progress" ADD CONSTRAINT "problem_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;