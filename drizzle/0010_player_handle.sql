DROP INDEX "player_name_ci";--> statement-breakpoint
ALTER TABLE "players" ADD COLUMN "handle" text DEFAULT 'jatekos.' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8) NOT NULL;--> statement-breakpoint
-- Existing profiles get a readable handle from their name ("Szőke Anna" -> "szoke.anna", then "szoke.anna2").
WITH cleaned AS (
  SELECT id, "created_at", trim(both '._' from left(regexp_replace(
    translate(lower(name), 'áàâäéèêëíìîïóòôöőúùûüűçñ', 'aaaaeeeeiiiiooooouuuuucn'), '[^a-z0-9_]+', '.', 'g'), 16)) AS base
  FROM "players"
), numbered AS (
  SELECT id, base, row_number() OVER (PARTITION BY base ORDER BY "created_at", id) AS n FROM cleaned WHERE length(base) >= 3
)
UPDATE "players" SET "handle" = numbered.base || CASE WHEN numbered.n = 1 THEN '' ELSE numbered.n::text END
FROM numbered WHERE "players".id = numbered.id;--> statement-breakpoint
CREATE UNIQUE INDEX "player_handle" ON "players" USING btree ("handle");
