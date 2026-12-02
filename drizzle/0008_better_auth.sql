CREATE TABLE "player_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"password" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "player_auth_rates" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"count" integer NOT NULL,
	"last_request" bigint NOT NULL,
	CONSTRAINT "player_auth_rates_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE TABLE "player_verifications" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_subscriptions" (
	"endpoint" text PRIMARY KEY NOT NULL,
	"player" uuid NOT NULL,
	"session" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "player_sessions" ADD COLUMN "token" text;--> statement-breakpoint
ALTER TABLE "player_sessions" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "player_sessions" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "player_sessions" ADD COLUMN "ip_address" text;--> statement-breakpoint
ALTER TABLE "player_sessions" ADD COLUMN "user_agent" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "email_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "image" text;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "locale" text DEFAULT 'hu' NOT NULL;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD CONSTRAINT "player_accounts_user_id_players_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_player_players_id_fk" FOREIGN KEY ("player") REFERENCES "public"."players"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_session_player_sessions_digest_fk" FOREIGN KEY ("session") REFERENCES "public"."player_sessions"("digest") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "player_accounts_provider_account" ON "player_accounts" USING btree ("provider_id","account_id");--> statement-breakpoint
CREATE INDEX "player_accounts_user" ON "player_accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "player_verifications_identifier" ON "player_verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "push_subscriptions_player_idx" ON "push_subscriptions" USING btree ("player");--> statement-breakpoint
ALTER TABLE "player_sessions" ADD CONSTRAINT "player_sessions_token_unique" UNIQUE("token");
--> statement-breakpoint
-- Existing profiles were created only after the owner redeemed an e-mail link.
UPDATE "players" SET "email_verified" = true;
