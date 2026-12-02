CREATE TABLE "music_duel_runs" (
	"duel" uuid NOT NULL,
	"player" uuid NOT NULL,
	"positions" integer[] DEFAULT '{}' NOT NULL,
	"result" jsonb,
	CONSTRAINT "music_duel_runs_duel_player_pk" PRIMARY KEY("duel","player")
);
--> statement-breakpoint
CREATE TABLE "music_duels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender" uuid NOT NULL,
	"recipient" uuid NOT NULL,
	"deck" uuid NOT NULL,
	"version" integer NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "music_duels_distinct_players" CHECK ("music_duels"."sender" <> "music_duels"."recipient")
);
--> statement-breakpoint
CREATE TABLE "friend_invites" (
	"player" uuid PRIMARY KEY NOT NULL,
	"digest" text NOT NULL,
	CONSTRAINT "friend_invites_digest_unique" UNIQUE("digest")
);
--> statement-breakpoint
CREATE TABLE "friend_pairs" (
	"first" uuid NOT NULL,
	"second" uuid NOT NULL,
	"requester" uuid,
	"accepted" boolean DEFAULT false NOT NULL,
	"first_blocked" boolean DEFAULT false NOT NULL,
	"second_blocked" boolean DEFAULT false NOT NULL,
	CONSTRAINT "friend_pairs_first_second_pk" PRIMARY KEY("first","second"),
	CONSTRAINT "friend_pairs_ordered" CHECK ("friend_pairs"."first" < "friend_pairs"."second"),
	CONSTRAINT "friend_pairs_valid_state" CHECK (
    (not "friend_pairs"."accepted" or "friend_pairs"."requester" is not null)
    and ("friend_pairs"."requester" is null or "friend_pairs"."requester" in ("friend_pairs"."first", "friend_pairs"."second"))
    and (not ("friend_pairs"."first_blocked" or "friend_pairs"."second_blocked") or "friend_pairs"."requester" is null)
  )
);
--> statement-breakpoint
ALTER TABLE "player_decks" ADD COLUMN "friends_shared" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "music_duel_runs" ADD CONSTRAINT "music_duel_runs_duel_music_duels_id_fk" FOREIGN KEY ("duel") REFERENCES "public"."music_duels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music_duel_runs" ADD CONSTRAINT "music_duel_runs_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music_duels" ADD CONSTRAINT "music_duels_sender_players_id_fk" FOREIGN KEY ("sender") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music_duels" ADD CONSTRAINT "music_duels_recipient_players_id_fk" FOREIGN KEY ("recipient") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "music_duels" ADD CONSTRAINT "music_duels_deck_version_deck_versions_deck_version_fk" FOREIGN KEY ("deck","version") REFERENCES "public"."deck_versions"("deck","version") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_invites" ADD CONSTRAINT "friend_invites_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_pairs" ADD CONSTRAINT "friend_pairs_first_players_id_fk" FOREIGN KEY ("first") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "friend_pairs" ADD CONSTRAINT "friend_pairs_second_players_id_fk" FOREIGN KEY ("second") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "music_duels_sender_idx" ON "music_duels" USING btree ("sender");--> statement-breakpoint
CREATE INDEX "music_duels_recipient_idx" ON "music_duels" USING btree ("recipient");--> statement-breakpoint
CREATE INDEX "friend_pairs_second_idx" ON "friend_pairs" USING btree ("second");