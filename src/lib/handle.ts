import { z } from "zod";
import { msg } from "@/lib/i18n/core";

/** The public, unique identifier of a profile ("@anna.dj"). Names may repeat, handles may not. */
export const handleMin = 3;
export const handleMax = 20;
const reserved = new Set(["admin", "musicgame", "music.game", "support", "backstage"]);

/** Null when the handle is fine, otherwise the one thing that is wrong with it. */
export function handleProblem(value: string): string | null {
  if (value.length < handleMin) return msg("Az azonosító legalább 3 karakter legyen.");
  if (value.length > handleMax) return msg("Az azonosító legfeljebb 20 karakter lehet.");
  const wrong = value.match(/[^a-z0-9._]/);
  if (wrong) return wrong[0] === " " ? msg("Az azonosítóban nem lehet szóköz.")
    : msg("Az azonosítóban csak ékezet nélküli kisbetű, szám, pont és aláhúzás lehet.");
  if (/^[._]|[._]$/.test(value)) return msg("Az azonosító betűvel vagy számmal kezdődjön és végződjön.");
  if (value.includes("..")) return msg("Az azonosítóban nem lehet két pont egymás után.");
  if (reserved.has(value)) return msg("Ez az azonosító foglalt.");
  return null;
}

/** Accepts what people type: surrounding space, a leading "@" and capitals are not mistakes. */
export const normalizeHandle = (value: string) => value.trim().replace(/^@/, "").toLowerCase();

export const handleSchema = z.string().transform(normalizeHandle).superRefine((value, ctx) => {
  const problem = handleProblem(value);
  if (problem) ctx.addIssue({ code: "custom", message: problem });
});

/** A readable starting point made from the player name: "Szőke Anna" becomes "szoke.anna". */
export function handleBase(name: string) {
  const clean = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9_]+/g, ".").replace(/^[._]+/, "").slice(0, 16).replace(/[._]+$/, "");
  return handleProblem(clean) ? "jatekos" : clean;
}
