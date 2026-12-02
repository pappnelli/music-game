import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, verify } from "node:crypto";
import test from "node:test";
import { handleBase, handleProblem, handleSchema } from "../src/lib/handle";
import { publicGenres } from "../src/lib/genreLabels";
import { songMatchesFilters } from "../src/lib/store/gameSlice";
import { buildEvent, frames, parseDsn } from "../src/lib/monitoring/report";
import { safePath, scrubText } from "../src/lib/monitoring/scrub";
import { profileSchema } from "../src/lib/playerTypes";
import { playerNameFrom } from "../src/lib/server/gameAuth";
import { allowedEndpoint, vapidHeader } from "../src/lib/server/webPush";

const token = "a".repeat(32) + "0123456789abcdef".repeat(2);
const id = "123e4567-e89b-42d3-a456-426614174000";

test("page paths lose invite codes, queries and identifiers", () => {
  assert.equal(safePath("https://example.test/profil#ellenorzes=" + token), "/profil");
  assert.equal(safePath("/paklik?id=" + id + "#meghivo=" + token), "/paklik");
  assert.equal(safePath("/buliszoba/" + id), "/buliszoba/:id");
  assert.equal(safePath("/demo/pakli"), "/demo/pakli");
  assert.equal(safePath("/" + token), "/:other");
});

test("error reports carry no address, link, code or name", () => {
  const text = scrubText(`Nope for jane.doe@example.com at https://x.test/baratok#meghivo=${token} id ${id} code ${token} from 192.168.1.20 name "Secret Team"`);
  for (const secret of ["jane", "x.test", token, id, "192.168", "Secret"]) assert.ok(!text.includes(secret), secret + " in " + text);
  const error = new Error("Failed for a@b.hu");
  error.stack = `Error: Failed for a@b.hu\n    at load (https://x.test/_next/static/chunks/app.js?dpl=${token}:10:5)`;
  const event = JSON.stringify(buildEvent(error, { runtime: "browser", path: "/buliszoba/" + id }));
  for (const secret of ["a@b.hu", "x.test", token, id]) assert.ok(!event.includes(secret), secret);
  assert.deepEqual(frames(error.stack), [{ function: "load", filename: "/_next/static/chunks/app.js", lineno: 10, colno: 5 }]);
});

test("the error service address comes only from a complete DSN", () => {
  assert.equal(parseDsn(undefined), null);
  assert.equal(parseDsn("https://example.test/1"), null);
  assert.equal(parseDsn("https://key@o1.ingest.example.test/42")?.url,
    "https://o1.ingest.example.test/api/42/envelope/?sentry_key=key&sentry_version=7");
});

test("push is only sent to known push services", () => {
  for (const good of ["https://fcm.googleapis.com/fcm/send/abc", "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc", "https://wns2-par02p.notify.windows.com/w/?token=abc"]) assert.ok(allowedEndpoint(good), good);
  for (const bad of ["http://fcm.googleapis.com/x", "https://fcm.googleapis.com:8443/x", "https://fcm.googleapis.com.evil.test/x",
    "https://user@fcm.googleapis.com/x", "https://127.0.0.1/x", "https://169.254.169.254/", "not a url"]) assert.ok(!allowedEndpoint(bad), bad);
});

test("the VAPID header is signed with the configured key", () => {
  const pair = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const jwk = pair.privateKey.export({ format: "jwk" });
  const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]).toString("base64url");
  const header = vapidHeader("https://fcm.googleapis.com/fcm/send/abc",
    { publicKey, privateKey: jwk.d!, subject: "mailto:test@example.test" }, 1_000_000);
  const [head, body, sign] = header.slice("vapid t=".length, header.indexOf(",")).split(".");
  assert.deepEqual(JSON.parse(Buffer.from(body, "base64url").toString()),
    { aud: "https://fcm.googleapis.com", exp: 1000 + 43200, sub: "mailto:test@example.test" });
  assert.ok(verify("sha256", Buffer.from(head + "." + body), { key: createPublicKey(pair.privateKey), dsaEncoding: "ieee-p1363" },
    Buffer.from(sign, "base64url")));
});

test("a Google display name becomes a valid player name", () => {
  assert.equal(playerNameFrom("Szőke  András (Sas)", "x@example.test"), "Szőke András Sas");
  assert.equal(playerNameFrom("★", "sas.susi@example.test"), "sas susi");
  assert.equal(playerNameFrom(undefined, undefined), "Játékos");
});

test("a player name may hold emoji, but not only invisible characters", () => {
  for (const good of ["Nelli 😊", "🎧🎶", "👩🏽‍🎤", "🇭🇺 DJ", "Anna_1"]) assert.ok(profileSchema.shape.name.safeParse(good).success, good);
  for (const bad of ["a<b>", "x@y", "‍‍", "--", "N"]) assert.ok(!profileSchema.shape.name.safeParse(bad).success, JSON.stringify(bad));
});

test("a handle suggestion is readable, valid and every refusal has its own reason", () => {
  assert.equal(handleBase("Szőke Anna"), "szoke.anna");
  assert.equal(handleBase("🎧🎶"), "jatekos");
  assert.equal(handleBase("DJ_" + "x".repeat(40)).length, 16);
  assert.equal(handleSchema.parse(" @Anna.DJ "), "anna.dj");
  const reasons = ["ab", "a".repeat(21), "anna dj", "ánna", ".anna", "an..na", "admin"].map(handleProblem);
  assert.ok(reasons.every(Boolean));
  assert.equal(new Set(reasons).size, reasons.length);
  assert.equal(handleProblem("anna_2.0"), null);
});

test("the B mark is not a genre players can pick, and songs without a genre stay playable on a list", () => {
  assert.deepEqual(publicGenres(["pop", "B"]), ["pop"]);
  const song = { id: "1", title: "t", artist: "a", year: 2000, genres: [] };
  assert.ok(songMatchesFilters(song, { selectedGenres: ["pop"], yearStart: 1990, yearEnd: 2010 }));
});
