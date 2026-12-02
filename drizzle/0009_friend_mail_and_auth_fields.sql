ALTER TABLE "friend_pairs" ADD COLUMN "mail_sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "access_token" text;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "refresh_token" text;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "id_token" text;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "access_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "refresh_token_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "player_accounts" ADD COLUMN "scope" text;