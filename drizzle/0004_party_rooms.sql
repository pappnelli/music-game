CREATE TABLE "party_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"host" text NOT NULL,
	"deck" uuid,
	"deck_version" integer,
	"sponsor" uuid,
	"session" text,
	"invite" text,
	"revision" integer DEFAULT 0 NOT NULL,
	"state" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "party_rooms" ADD CONSTRAINT "party_rooms_sponsor_players_id_fk" FOREIGN KEY ("sponsor") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "party_rooms" ADD CONSTRAINT "party_rooms_deck_deck_version_deck_versions_deck_version_fk" FOREIGN KEY ("deck","deck_version") REFERENCES "public"."deck_versions"("deck","version") ON DELETE cascade ON UPDATE no action;
