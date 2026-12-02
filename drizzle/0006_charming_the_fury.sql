CREATE TABLE "game_results" (
	"player" uuid NOT NULL,
	"id" uuid NOT NULL,
	"kind" text NOT NULL,
	"deck_name" text NOT NULL,
	"rounds" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"teams" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"finished_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_results_player_id_pk" PRIMARY KEY("player","id")
);
--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "mail_friends" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "mail_duels" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "game_results" ADD CONSTRAINT "game_results_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "game_results_player_idx" ON "game_results" USING btree ("player","finished_at");