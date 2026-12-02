CREATE TABLE "player_decks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner" uuid NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"invite" text,
	"copyable" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email_challenges" (
	"digest" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"purpose" text NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deck_launches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deck" uuid NOT NULL,
	"version" integer NOT NULL,
	"device" text NOT NULL,
	"session" text,
	"invite" text,
	"mode" text NOT NULL,
	"rules" jsonb NOT NULL,
	"song_ids" text[] NOT NULL,
	"progress" jsonb
);
--> statement-breakpoint
CREATE TABLE "player_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"until" timestamp with time zone NOT NULL,
	"attempts" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_sessions" (
	"digest" text PRIMARY KEY NOT NULL,
	"player" uuid NOT NULL,
	"expires" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "players" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"avatar" text DEFAULT 'primary' NOT NULL,
	"genres" text[] DEFAULT '{}' NOT NULL,
	"eras" text[] DEFAULT '{}' NOT NULL,
	CONSTRAINT "players_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "party_presets" (
	"player" uuid NOT NULL,
	"name" text NOT NULL,
	"rules" jsonb NOT NULL,
	CONSTRAINT "party_presets_player_name_pk" PRIMARY KEY("player","name")
);
--> statement-breakpoint
CREATE TABLE "deck_versions" (
	"deck" uuid NOT NULL,
	"version" integer NOT NULL,
	"content" jsonb NOT NULL,
	CONSTRAINT "deck_versions_deck_version_pk" PRIMARY KEY("deck","version")
);
--> statement-breakpoint
ALTER TABLE "player_decks" ADD CONSTRAINT "player_decks_owner_players_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_launches" ADD CONSTRAINT "deck_launches_deck_player_decks_id_fk" FOREIGN KEY ("deck") REFERENCES "public"."player_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_sessions" ADD CONSTRAINT "player_sessions_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_presets" ADD CONSTRAINT "party_presets_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_versions" ADD CONSTRAINT "deck_versions_deck_player_decks_id_fk" FOREIGN KEY ("deck") REFERENCES "public"."player_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "player_name_ci" ON "players" USING btree (lower("name"));