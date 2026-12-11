CREATE TABLE "content_pipeline" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"repo_id" uuid NOT NULL,
	"stage" text DEFAULT 'script_review' NOT NULL,
	"script" jsonb,
	"script_comment" text,
	"script_approved_at" timestamp with time zone,
	"video_id" uuid,
	"video_comment" text,
	"video_approved_at" timestamp with time zone,
	"attempts" integer DEFAULT 0 NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "content_pipeline_stage_chk" CHECK ("content_pipeline"."stage" in ('script_review','script_changes','script_approved','video_pending','video_review','video_changes','published','failed'))
);
--> statement-breakpoint
ALTER TABLE "content_pipeline" ADD CONSTRAINT "content_pipeline_repo_id_repos_id_fk" FOREIGN KEY ("repo_id") REFERENCES "public"."repos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_pipeline" ADD CONSTRAINT "content_pipeline_video_id_videos_id_fk" FOREIGN KEY ("video_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "content_pipeline_repo_uq" ON "content_pipeline" USING btree ("repo_id");--> statement-breakpoint
CREATE INDEX "content_pipeline_stage_idx" ON "content_pipeline" USING btree ("stage");