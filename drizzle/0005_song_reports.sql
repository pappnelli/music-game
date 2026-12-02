CREATE TABLE "song_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"song_id" text NOT NULL,
	"kind" text NOT NULL,
	"reason" text NOT NULL,
	"heard_year" integer NOT NULL,
	"heard_spotify_id" text,
	"recording" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "song_reports_pending_unique" ON "song_reports" USING btree ("song_id","kind","reason") WHERE "song_reports"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "song_reports_queue" ON "song_reports" USING btree ("status","created_at");