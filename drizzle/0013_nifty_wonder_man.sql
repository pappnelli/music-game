CREATE TABLE "deck_members" (
	"deck" uuid NOT NULL,
	"player" uuid NOT NULL,
	"role" text NOT NULL,
	CONSTRAINT "deck_members_deck_player_pk" PRIMARY KEY("deck","player"),
	CONSTRAINT "deck_members_role" CHECK ("deck_members"."role" in ('view', 'edit'))
);
--> statement-breakpoint
ALTER TABLE "deck_members" ADD CONSTRAINT "deck_members_deck_player_decks_id_fk" FOREIGN KEY ("deck") REFERENCES "public"."player_decks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deck_members" ADD CONSTRAINT "deck_members_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "deck_members_player_idx" ON "deck_members" USING btree ("player");