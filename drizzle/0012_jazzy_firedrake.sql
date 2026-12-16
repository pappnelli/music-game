CREATE TABLE "player_spotify" (
	"player" uuid PRIMARY KEY NOT NULL,
	"spotify_user" text NOT NULL,
	"refresh_token" text NOT NULL,
	"scope" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "player_spotify" ADD CONSTRAINT "player_spotify_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;