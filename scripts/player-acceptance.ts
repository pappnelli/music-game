// Run after the production build against an isolated loopback PostgreSQL database.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { createServer } from "node:http";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { warmupDeck } from "../src/lib/warmupDeck";
import { testDuelRematch, testFriendsAndDuel } from "./friends-duel-acceptance";
import { testSongReports } from "./song-reports-acceptance";
import { testAdmins } from "./admins-acceptance";
import { testPartyRoom } from "./party-room-acceptance";
import { checkProfileHistory, readHistory, testHostedHistory } from "./history-acceptance";
import * as XLSX from "xlsx";
import { pushEnv, testLanguageAndPush } from "./language-push-acceptance";
import { choose } from "./ui-helpers";

async function main() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  assert(["127.0.0.1", "localhost"].includes(url.hostname) && url.pathname.endsWith("_test"), "A dedicated local *_test database is required");
  const sql = postgres(url.href, { max: 1 });
  const base = "http://127.0.0.1:" + (process.env.TEST_APP_PORT ?? "3317");
  const mailbox = new Map<string, string>();
  let rejectedMail = 0;
  const inbox = createServer(async (request, response) => {
    let payload = "";
    for await (const chunk of request) payload += String(chunk);
    const mail = JSON.parse(payload) as { to: string[]; text: string };
    const link = mail.text.match(/http:\/\/127\.0\.0\.1:[0-9]+\/api\/jatekos-auth\/\S+/)?.[0];
    if (link) mailbox.set(mail.to[0], link);
    else rejectedMail++;
    response.writeHead(link ? 200 : 429, { "Content-Type": "application/json" });
    response.end(JSON.stringify(link ? { id: randomUUID() } : { message: "Test delivery rejected" }));
  });
  let app: ReturnType<typeof spawn> | undefined;
  let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
  const suffix = randomUUID().slice(0, 8);
  const adminEmail = "editor-" + suffix + "@example.test";
  const ownerEmail = "owner-" + suffix + "@example.test";
  const guestEmail = "guest-" + suffix + "@example.test";
  async function post(ctx: BrowserContext, route: string, data: object, status = 200) {
    const res = await ctx.request.post(base + "/api/" + route, { data, headers: { Origin: base } });
    assert.equal(res.status(), status, route + " " + JSON.stringify(data).slice(0, 55) + " " + (res.ok() ? "" : await res.text()));
    return res.json();
  }
  const password = "Music game test password 1";
  const recoveredPassword = "Music game test password 2";
  async function mailLink(email: string) {
    for (let i = 0; i < 50 && !mailbox.has(email); i++) await delay(100);
    const link = mailbox.get(email);
    assert.ok(link, "Expected a message from the local Resend substitute");
    mailbox.delete(email);
    return link;
  }
  async function verify(page: Page, email: string, purpose: "register" | "login" | "recover") {
    mailbox.delete(email);
    await page.goto(base + "/profil");
    await choose(page.getByLabel("Fiókművelet"), purpose);
    await page.getByLabel("Privát e-mail-cím").fill(email);
    if (purpose === "register") {
      await page.getByLabel("Játékosnév").fill("Lemez-" + randomUUID().slice(0, 12));
      await page.getByLabel("Jelszó", { exact: true }).fill(password);
      await page.getByRole("button", { name: "Regisztráció", exact: true }).click();
      await page.getByText("Az e-mail-címed megerősítéséhez nézd meg a postafiókodat.").waitFor();
      const unverified = await page.request.post(base + "/api/jatekos-auth/sign-in/email", {
        data: { email, password }, headers: { Origin: base },
      });
      assert.equal(unverified.status(), 403);
      await page.goto(await mailLink(email));
    } else if (purpose === "recover") {
      await page.getByRole("button", { name: "Visszaállító link kérése" }).click();
      await page.goto(await mailLink(email));
      const token = new URL(page.url()).searchParams.get("token");
      assert.ok(token);
      await page.getByLabel("Új jelszó", { exact: true }).fill(recoveredPassword);
      await page.getByRole("button", { name: "Új jelszó mentése" }).click();
      await page.getByText("Az új jelszó elkészült. Most már bejelentkezhetsz.").waitFor();
      await post(page.context(), "jatekos-auth/reset-password", { token, newPassword: recoveredPassword }, 400);
    }
    await choose(page.getByLabel("Fiókművelet"), "login");
    await page.getByLabel("Privát e-mail-cím").fill(email);
    await page.getByLabel("Jelszó", { exact: true }).fill(purpose === "register" ? password : recoveredPassword);
    await page.getByRole("button", { name: "Bejelentkezés", exact: true }).click();
    try {
      await page.waitForURL(base + "/paklik", { timeout: 15_000 });
    } catch (error) {
      throw new Error("Profile sign-in did not open the library: " + (await page.getByRole("alert").allTextContents()).join(" "), { cause: error });
    }
  }

  async function checkAddressChange(runningBrowser: Awaited<ReturnType<typeof chromium.launch>>, guest: BrowserContext) {
    const legacyEmail = "legacy-" + suffix + "@example.test";
    const newEmail = "changed-" + suffix + "@example.test";
    const [{ id: legacyId }] = await sql`insert into players (name, email, email_verified)
      values (${"Régi " + suffix}, ${legacyEmail}, true) returning id`;
    const legacyContext = await runningBrowser.newContext({ locale: "hu-HU",
      extraHTTPHeaders: { "x-forwarded-for": "127.0.0.33" } });
    const legacyProfile = await legacyContext.newPage();
    await verify(legacyProfile, legacyEmail, "recover");
    const oldAddress = await post(legacyContext, "player/export", {});
    assert.equal(oldAddress.profile.email, legacyEmail);
    await post(legacyContext, "jatekos-auth/change-email", { newEmail, callbackURL: "/profil" });
    assert.equal((await sql`select email from players where id = ${legacyId}`)[0].email, legacyEmail);
    await legacyProfile.goto(await mailLink(newEmail));
    assert.equal((await sql`select email from players where id = ${legacyId}`)[0].email, newEmail);
    const friendState = async () => (await (await guest.request.get(base + "/api/friends")).json()).outgoing;
    await post(guest, "friends", { action: "send", target: { email: legacyEmail } });
    assert.ok(!(await friendState()).some((friend: { id: string }) => friend.id === legacyId));
    await post(guest, "friends", { action: "send", target: { email: newEmail } });
    assert.ok((await friendState()).some((friend: { id: string }) => friend.id === legacyId));
    await post(legacyContext, "friends", { action: "send", target: { email: guestEmail } });
    assert.ok((await (await legacyContext.request.get(base + "/api/friends")).json()).friends.length);
    await post(legacyContext, "jatekos-auth/revoke-sessions", {});
    await post(legacyContext, "player/export", {}, 401);
    await legacyContext.close();
    console.log("PASS legacy profile recovery, verified e-mail change, new-address friend request and global sign-out");
  }

  try {
    await migrate(drizzle(sql), { migrationsFolder: resolve("drizzle") });
    console.log("PASS local PostgreSQL migrations");
    const work = mkdtempSync(join(tmpdir(), "music-seed-"));
    try {
      mkdirSync(join(work, "data"));
      const artist = "Seed " + suffix;
      const rows = ["Első", "Második"].map((title, i) => ({ artist, title, year: 1980 + i }));
      async function importRows() {
        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Songs");
        XLSX.writeFile(book, join(work, "data", "hits-clean.xlsx"));
        execFileSync(process.execPath, [resolve("node_modules/tsx/dist/cli.mjs"), resolve("scripts/seed.ts")],
          { cwd: work, windowsHide: true, env: { ...process.env, DATABASE_URL: url.href } });
        return sql`select id, title from songs where artist = ${artist} order by title`;
      }
      const original = await importRows();
      rows.reverse();
      rows[0].year = 1990;
      assert.equal(original.length, 2);
      assert.deepEqual(Array.from(await importRows()), Array.from(original));
      console.log("PASS stable catalog IDs after spreadsheet reorder and year correction");
    } finally { rmSync(work, { recursive: true, force: true }); }
    await new Promise<void>((ok, fail) => { inbox.once("error", fail); inbox.listen(0, "127.0.0.1", ok); });
    const address = inbox.address();
    assert.ok(address && typeof address !== "string");
    app = spawn(process.execPath, ["--require", resolve("scripts/fixtures/capture-resend.cjs"), "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", new URL(base).port], {
      stdio: ["ignore", "pipe", "pipe"], windowsHide: true,
      env: { ...process.env, NODE_ENV: "production", DATABASE_URL: url.href, PLAYER_APP_URL: base,
        PLAYER_AUTH_SECRET: randomUUID(), RESEND_API_KEY: "local-test", PLAYER_MAIL_FROM: "game@example.test",
        TEST_RESEND_INBOX: "http://127.0.0.1:" + address.port + "/emails", PLAYER_TRUSTED_IP_HEADER: "x-forwarded-for",
        NEXTAUTH_URL: base, NEXTAUTH_SECRET: randomUUID(), ADMIN_EMAILS: adminEmail, ENABLE_PLAYER_PROFILES: "true", ...pushEnv } });
    let diagnostics = "";
    app.stdout?.on("data", d => { diagnostics = (diagnostics + d).slice(-1500); });
    app.stderr?.on("data", d => { diagnostics = (diagnostics + d).slice(-1500); });
    for (let i = 0; i < 120; i++) {
      if (app.exitCode !== null) throw new Error(diagnostics);
      try { if ((await fetch(base + "/api/player")).ok) break; } catch {}
      await delay(300);
    }
    browser = await chromium.launch({ executablePath: process.env.TEST_CHROMIUM_PATH, channel: process.env.TEST_CHROMIUM_PATH ? undefined : "chrome", headless: true });
    if (process.env.TEST_ACCOUNT_FLOW_ONLY === "true") {
      const owner = await browser.newContext({ locale: "hu-HU",
        extraHTTPHeaders: { "x-forwarded-for": "127.0.0.31" } });
      const guest = await browser.newContext({ locale: "hu-HU",
        extraHTTPHeaders: { "x-forwarded-for": "127.0.0.32" } });
      const page = await owner.newPage();
      await verify(page, ownerEmail, "register");
      await verify(await guest.newPage(), guestEmail, "register");
      const previous = await browser.newContext({ locale: "hu-HU", storageState: await owner.storageState() });
      await owner.clearCookies();
      await verify(page, ownerEmail, "recover");
      await post(previous, "player/export", {}, 401);
      await checkAddressChange(browser, guest);
      await post(owner, "jatekos-auth/change-password", { currentPassword: recoveredPassword, newPassword: password, revokeOtherSessions: true });
      await post(owner, "jatekos-auth/sign-out", {});
      await post(owner, "player/export", {}, 401);
      await post(owner, "jatekos-auth/sign-in/email", { email: ownerEmail, password });
      await post(owner, "jatekos-auth/delete-user", {}, 400);
      await post(owner, "jatekos-auth/delete-user", { password });
      await post(owner, "player/export", {}, 401);
      console.log("PASS browser account flows: verified registration, sign-in, recovery, password change, sign-out and deletion");
      return;
    }
    await testPartyRoom(browser, base);
    await testSongReports(browser, base, sql, adminEmail, suffix);
    await testAdmins(browser, base, sql, adminEmail, suffix);
    const owner = await browser.newContext({ locale: "hu-HU" });
    const guest = await browser.newContext({ locale: "hu-HU", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    const outsider = await browser.newContext({ locale: "hu-HU", reducedMotion: "reduce" });
    const a = await owner.newPage();
    const b = await guest.newPage();
    const deckName = "Péntek " + suffix;
    const memory = "Az első közös koncertünk " + suffix;
    await a.goto(base + "/paklik");
    await a.getByLabel("Lista neve").fill(deckName);
    await a.getByLabel("Beillesztett dallista").fill(warmupDeck.map(s => [s.artist, s.title, s.year].join(" – ")).join("\n"));
    await a.getByRole("button", { name: "Lista ellenőrzése" }).click();
    await a.getByText(/5 sorból 5 játszható/).waitFor();
    for (const field of await a.getByLabel("Személyes emlék a felfedéshez").all()) await field.fill(memory);
    await a.getByRole("button", { name: "Mentés a listáim közé" }).click();
    await verify(a, ownerEmail, "register");
    assert.equal(await a.getByLabel("Lista neve").inputValue(), deckName);
    await a.getByRole("button", { name: "Mentés a listáim közé" }).click();
    await a.waitForURL(/paklik\?id=/);
    const id = new URL(a.url()).searchParams.get("id")!;
    await a.getByText("Privát · csak te éred el.").waitFor();
    assert.equal(await a.evaluate(() => localStorage.getItem("music-game:guest-deck-draft:v1")), null);
    console.log("PASS guest import, email verification, password sign-in, private claim");

    const setup = await owner.newPage();
    await setup.goto(base + "/setup?pakli=" + id);
    for (const team of ["Nap", "Hold"]) {
      await setup.getByRole("textbox", { name: "Új csapat neve" }).fill(team);
      await setup.getByRole("button", { name: "Csapat hozzáadása" }).click();
    }
    await setup.getByRole("button", { name: "Mentés", exact: true }).click();
    await setup.getByLabel("Beállítás neve").fill("Péntek este");
    await setup.getByRole("button", { name: "Beállítás mentése" }).click();
    await setup.getByText("Partibeállítás mentve.").waitFor();
    await setup.reload();
    await choose(setup.getByRole("combobox", { name: "Mentett partibeállítások" }), "Péntek este");
    await setup.getByText("Betöltött beállítás · Péntek este").waitFor();
    const savedHome = await (await owner.request.get(base + "/api/player")).json();
    assert.deepEqual(savedHome.presets[0].rules.teams.map((t: {name: string}) => t.name), ["Nap", "Hold"]);
    await setup.close();

    const solo = await owner.newPage();
    await solo.goto(base + "/solo?pakli=" + id);
    await solo.getByRole("button", { name: "Szóló indítása" }).click();
    await solo.getByRole("group", { name: "Idővonal" }).locator("[data-slot-plus]").first().click();
    await solo.getByRole("button", { name: "Megfejtés felfedése" }).click();
    await solo.getByText(memory, { exact: true }).waitFor();
    await solo.reload();
    await solo.getByText(memory, { exact: true }).waitFor();
    const originalSolo = await solo.evaluate(() => localStorage.getItem("music-game:launch:solo"));
    const originalSoloState = (await post(owner, "decks", { action: "resume", id: originalSolo })).progress;
    await solo.getByRole("button", { name: "Befejezem" }).click();
    await solo.getByRole("button", { name: "Visszavágó ugyanazzal a listával" }).click();
    await solo.getByRole("group", { name: "Idővonal" }).waitFor();
    const nextSolo = await solo.evaluate(() => localStorage.getItem("music-game:launch:solo"));
    assert.notEqual(nextSolo, originalSolo);
    const nextSoloState = (await post(owner, "decks", { action: "resume", id: nextSolo })).progress;
    assert.deepEqual(nextSoloState.deckIds.sort(), originalSoloState.deckIds.sort());
    await post(outsider, "decks", { action: "rematch", id: originalSolo }, 404);
    const finished = (await readHistory(owner, base)).entries;
    assert.equal(finished.length, 1);
    assert.equal(finished[0].id, originalSolo);
    assert.equal(finished[0].deckName, deckName);
    assert.equal(finished[0].score?.rounds, 1);
    await solo.close();
    console.log("PASS private solo reveal, reload, same-deck rematch and outsider denial");

    const repeated = { kind: "solo", id: originalSolo, deck: id, rounds: [{ year: 1900, correct: false }, { year: 1901, correct: false }] };
    await Promise.all([post(owner, "player/history", repeated), post(owner, "player/history", repeated)]);
    assert.deepEqual((await readHistory(owner, base)).entries, finished);
    assert.deepEqual(await post(outsider, "player/history", repeated), { saved: false });
    assert.equal((await outsider.request.get(base + "/api/player/history")).status(), 401);
    assert.equal((await outsider.request.get(base + "/api/player/mail")).status(), 401);
    assert.equal((await owner.request.post(base + "/api/player/history", { data: repeated, headers: { Origin: "http://evil.test" } })).status(), 403);
    await post(owner, "player/history", { ...repeated, kind: "room" }, 400);
    await testHostedHistory(browser, owner, base, post, id, deckName);
    console.log("PASS history: solo, party and room recorded once, repeated and foreign submissions ignored or refused");

    await post(outsider, "decks", { action: "view", id }, 404);
    await post(outsider, "decks", { action: "share", id }, 404);
    assert.equal((await owner.request.get(base + "/api/backstage/songs")).status(), 401);
    await a.getByRole("button", { name: "Meghívólink létrehozása" }).click();
    const invite = await a.getByLabel("Meghívólink", { exact: true }).inputValue();
    await b.goto(invite);
    await b.getByRole("heading", { name: deckName }).waitFor();
    const view = await post(guest, "decks", { action: "view", id });
    const roomInput = { version: 1, rules: { deck: id, genre: ["Klasszikus", "Ragtime"], yearStart: 1700, yearEnd: 2026,
      songsPerYear: null, startingTokens: 3, winCondition: 3, finalRoundRule: "complete", musicMode: "qr" } };
    await post(outsider, "rooms", roomInput, 404);
    const privateRoom = await post(guest, "rooms", roomInput);
    const privatePath = "rooms/" + privateRoom.id;
    const privateState = () => guest.request.get(base + "/api/" + privatePath);
    assert.equal((await (await privateState()).json()).version, 1);
    await post(outsider, privatePath, { action: "start", round: 0, revision: 0 }, 403);
    assert.equal(view.entries, undefined);
    assert(!JSON.stringify(view).includes(memory) && !JSON.stringify(view).includes(ownerEmail));
    await post(guest, "decks", { action: "save", id }, 404);
    await post(guest, "decks", { action: "copy", id }, 404);
    await b.getByRole("link", { name: "Játékest beállítása" }).click();
    for (const name of ["Piros", "Kék"]) {
      await b.getByRole("textbox", { name: "Új csapat neve" }).fill(name);
      await b.getByRole("button", { name: "Csapat hozzáadása" }).click();
    }
    await b.getByRole("button", { name: "Kezdődjön a buli!" }).click();
    await b.waitForURL(/\/game(?:\?|$)/);
    const run = await b.evaluate(() => localStorage.getItem("music-game:launch:party"));
    assert.ok(run);
    const snapshot = (await post(guest, "decks", { action: "resume", id: run })).progress;
    assert.equal(snapshot.launch.version, 1);
    assert.equal(snapshot.teams.length, 2);
    await post(guest, "decks", { action: "reveal", id: run, song: snapshot.currentSong.id }, 404);
    await post(outsider, "decks", { action: "resume", id: run }, 404);
    assert(!await b.getByText(memory).count());
    await b.locator("[data-slot-plus]").first().click();
    await b.getByRole("button", { name: "Megfejtés felfedése" }).click();
    await b.getByText(memory, { exact: true }).waitFor();
    await b.reload();
    await b.getByText(memory, { exact: true }).waitFor();
    assert(!await b.evaluate(() => (localStorage.getItem("persist:root") ?? "").includes("warmup-elise")));
    console.log("PASS second mobile browser, party launch, reveal-only memory, protected reload, outsider and Backstage checks");

    await a.getByRole("button", { name: "Lista szerkesztése" }).click();
    await a.getByLabel("Lista neve").fill(deckName + " II");
    await a.getByRole("button", { name: "Új verzió mentése" }).click();
    await a.getByRole("heading", { name: deckName + " II" }).waitFor();
    assert.equal((await (await privateState()).json()).version, 1);
    await post(guest, "rooms", roomInput, 409);
    assert.equal((await post(guest, "decks", { action: "resume", id: run })).progress.launch.version, 1);
    await post(owner, "decks", { action: "save", id, version: 1 }, 409);
    await a.getByLabel("Saját másolat engedélyezése").click();
    await a.getByRole("checkbox", { name: "Saját másolat engedélyezése", checked: true }).waitFor();
    await verify(b, guestEmail, "register");
    const copy = await post(guest, "decks", { action: "copy", id });
    assert.equal((await post(guest, "decks", { action: "view", id: copy.id })).shared, false);
    await a.getByRole("button", { name: "Meghívó visszavonása" }).click();
    await a.getByText("A meghívólinket visszavontad.").waitFor();
    assert.equal((await privateState()).status(), 404);
    await post(guest, "rooms", { ...roomInput, version: 2 }, 404);
    console.log("PASS room invitation authority, pinned private deck version and revocation");
    await post(guest, "decks", { action: "view", id }, 404);
    await post(guest, "decks", { action: "start", id, version: 2, mode: "party" }, 404);
    await post(guest, "decks", { action: "resume", id: run }, 404);
    await post(outsider, "decks", { action: "join", id, token: invite.split("meghivo=")[1] }, 404);
    await post(guest, "decks", { action: "view", id: copy.id });
    console.log("PASS immutable version, stale edit conflict, independent copy, revoked access and link");

    const profile = { name: "Nelli " + suffix, genres: ["Pop"], eras: ["1990"], avatar: "accent" };
    // Two players may share a name; the public handle is unique and every refusal names its field.
    const handle = "nelli." + suffix;
    await post(owner, "player", { action: "profile", profile: { ...profile, handle } });
    assert.ok((await post(guest, "player", { action: "profile", profile: { ...profile, handle } }, 409)).fields.handle);
    assert.ok((await post(guest, "player", { action: "profile", profile: { ...profile, handle: "két szó" } }, 400)).fields.handle);
    assert.ok((await post(guest, "player", { action: "profile", profile: { ...profile, name: "x" } }, 400)).fields.name);
    await post(guest, "player", { action: "profile", profile });
    const guestHandle = (await (await guest.request.get(base + "/api/player")).json()).profile.handle;
    assert.notEqual(guestHandle, handle);
    assert.equal((await (await guest.request.get(base + "/api/player/handle?value=%40" + handle.toUpperCase())).json()).problem !== null, true);
    assert.equal((await (await owner.request.get(base + "/api/player/handle?value=" + handle)).json()).problem, null);
    assert.ok((await post(guest, "friends", { action: "send", target: { handle: "nincs." + suffix } }, 404)).fields.target);
    await b.goto(base + "/profil");
    await b.getByRole("tab", { name: "Fiók" }).click();
    await b.getByLabel("Nyilvános @azonosító").fill(handle);
    await b.getByText("Ez az azonosító már foglalt.").waitFor();
    assert.equal(await b.getByRole("button", { name: "Profil mentése" }).isDisabled(), true);
    console.log("PASS public handle: unique, live availability, field errors, same display name allowed");
    const recipient = "Párbaj " + suffix;
    await post(guest, "player", { action: "profile", profile: { ...profile, name: recipient } });
    await testFriendsAndDuel(a, b, await outsider.newPage(), base, profile.name, recipient, ownerEmail, guestEmail, () => rejectedMail);
    await testDuelRematch(sql);
    // Profile settings: guests get nothing, bad values are refused, a second browser receives them.
    const readSettings = async (ctx: BrowserContext) => (await ctx.request.get(base + "/api/player/settings")).json();
    assert.deepEqual(await readSettings(outsider), { player: null, settings: null });
    const ownerId = (await readSettings(owner)).player;
    const chosen = { volume: 35, haptics: false, reduceMotion: true, soundEffects: false, theme: "light" };
    await post(outsider, "player/settings", { player: ownerId, settings: chosen }, 401);
    await post(owner, "player/settings", { player: ownerId, settings: { ...chosen, volume: 101 } }, 400);
    assert.equal((await post(guest, "player/settings", { player: ownerId, settings: chosen })).ok, false);
    await a.goto(base + "/beallitasok");
    await a.getByText(/a játékprofilodba mentődnek/).waitFor();
    await a.getByRole("slider").press("Home");
    for (let i = 0; i < 7; i++) await a.getByRole("slider").press("ArrowRight");
    for (const name of ["Hangjelzések a játékban", "Animációk csökkentése"]) await a.getByRole("switch", { name }).click();
    await a.getByRole("radio", { name: "Világos" }).click();
    const expected = { ...chosen, haptics: true };
    for (let i = 0; i < 40 && JSON.stringify((await readSettings(owner)).settings) === "null"; i++) await delay(100);
    for (let i = 0; i < 40; i++) {
      const saved = (await readSettings(owner)).settings;
      if (saved?.volume === 35 && saved.theme === "light" && saved.reduceMotion && !saved.soundEffects) break;
      await delay(100);
    }
    assert.deepEqual((await readSettings(owner)).settings, expected);
    const second = await browser.newContext({ locale: "hu-HU", storageState: { cookies: (await owner.storageState()).cookies, origins: [] } });
    const elsewhere = await second.newPage();
    await elsewhere.goto(base + "/beallitasok");
    await elsewhere.locator("html[data-reduce-motion]:not(.dark)").waitFor();
    assert.equal(await elsewhere.getByRole("slider").getAttribute("aria-valuenow"), "35");
    // A device that already has different settings takes the profile's copy and does not overwrite it.
    await elsewhere.evaluate(value => localStorage.setItem("music-game:settings:v1", value), JSON.stringify({ ...expected, volume: 80 }));
    await elsewhere.reload();
    await elsewhere.getByText(/a játékprofilodba mentődnek/).waitFor();
    await elsewhere.waitForFunction(() => document.querySelector("[role=slider]")?.getAttribute("aria-valuenow") === "35");
    await delay(1500);
    assert.equal((await readSettings(owner)).settings.volume, 35);
    await second.close();
    // The other profile keeps its own copy: neither the refused write nor the owner's change reached it.
    assert.notEqual((await readSettings(guest)).settings?.volume, 35);
    console.log("PASS profile settings: authorization, validation, save from the page, restore in a second browser");
    await post(outsider, "player/export", {}, 401);
    assert.equal((await owner.request.post(base + "/api/player/export", { data: {}, headers: { Origin: "http://evil.test" } })).status(), 403);
    await a.goto(base + "/profil");
    const downloading = a.waitForEvent("download");
    await a.getByRole("tab", { name: "Fiók" }).click();
    await a.getByRole("button", { name: "Adataim letöltése" }).click();
    const download = await downloading;
    assert.equal(download.suggestedFilename(), "music-game-adataim.json");
    const text = readFileSync((await download.path())!, "utf8");
    const exported = JSON.parse(text);
    assert.equal(exported.profile.email, ownerEmail);
    assert.equal(exported.profile.name, profile.name);
    assert.equal(exported.presets[0].name, "Péntek este");
    const exportedDeck = exported.decks.find((d: { id: string }) => d.id === id);
    assert.equal(exportedDeck.versions.length, 2);
    assert.equal(exportedDeck.versions[1].entries[0].memory, memory);
    assert.ok(exportedDeck.versions[1].entries[0].title);
    assert.ok(exported.duels.length);
    assert.deepEqual(exported.history.map((e: { kind: string }) => e.kind).sort(), ["duel", "party", "room", "solo"]);
    assert.deepEqual(exported.emailNotifications, { friends: false, duels: false });
    assert.equal(exported.settings.volume, 35);
    await checkProfileHistory(a, base);
    await checkProfileHistory(b, base);
    const stats = (await readHistory(owner, base)).stats;
    assert.equal(stats.hosted, 2);
    assert.deepEqual([stats.games, stats.rounds], [2, 6]);
    console.log("PASS own statistics, history on desktop and mobile profile, history and mail settings in the export");
    assert(!text.includes(guestEmail));
    assert(!/"(theirs|opponentResult|digest|invite|session|credential|device|pendingSongs|memories)":/.test(text));
    assert(!/[0-9a-f]{64}/.test(text));
    const theirs = await post(guest, "player/export", {});
    assert.equal(theirs.profile.email, guestEmail);
    assert(!JSON.stringify(theirs).includes(ownerEmail));
    assert(theirs.decks.every((d: { id: string }) => d.id !== id));
    // The guest copied the owner's deck, so the memory may be in their own decks, never elsewhere.
    assert(!JSON.stringify([theirs.duels, theirs.rooms]).includes(memory));
    assert(!/"(theirs|opponentResult|credential|pendingSongs|memories)":/.test(JSON.stringify(theirs)));
    console.log("PASS own data export: authentication, origin check, download, no foreign private data or codes");
    await testLanguageAndPush(browser, base, owner, sql, post);
    const old = await owner.storageState();
    const oldSession = await browser.newContext({ locale: "hu-HU", storageState: old });
    // Simulate loss of the owner's local session while the other browser still has it.
    await owner.clearCookies();
    await verify(a, ownerEmail, "recover");
    await post(oldSession, "decks", { action: "view", id }, 404);
    const activeTab = await owner.newPage();
    await activeTab.goto(base + "/paklik?id=" + id);
    await activeTab.getByRole("heading", { name: deckName + " II" }).waitFor();
    await a.goto(base + "/profil");
    await a.getByRole("tab", { name: "Fiók" }).click();
    await a.getByRole("button", { name: "Kijelentkezés", exact: true }).click();
    await a.waitForURL(base + "/paklik");
    await activeTab.getByText("A lista vagy a mentés nem érhető el.").waitFor();
    await post(owner, "decks", { action: "view", id }, 404);
    assert.equal((await (await owner.request.get(base + "/api/player")).json()).profile, null);
    await verify(a, ownerEmail, "login");
    const signedIn = await (await owner.request.get(base + "/api/player")).json();
    assert.deepEqual(signedIn.profile, { ...profile, icons: [], handle, email: ownerEmail, hasPassword: true });
    await checkAddressChange(browser, guest);
    await post(guest, "player/history", { kind: "solo", id: randomUUID(), deck: "warmup", rounds: [{ year: 1900, correct: true }] });
    const [{ id: guestId }] = await sql`select id from players where email = ${guestEmail}`;
    assert.equal((await sql`select 1 from game_results where player = ${guestId}`).length, 1);
    const beforeDelete = await readHistory(owner, base);
    await post(guest, "jatekos-auth/delete-user", { password });
    assert.equal((await sql`select 1 from game_results where player = ${guestId}`).length, 0);
    const afterDelete = await readHistory(owner, base);
    assert.deepEqual(afterDelete.stats, beforeDelete.stats);
    const kept = afterDelete.entries.filter(e => e.kind === "duel");
    assert.equal(kept.length, 1);
    assert.deepEqual(kept[0].score, beforeDelete.entries.find(e => e.id === kept[0].id)?.score);
    assert.deepEqual([kept[0].deckName, kept[0].rounds, kept[0].duel], [undefined, undefined, undefined]);
    assert(!JSON.stringify(kept).includes(recipient));
    await post(guest, "decks", { action: "view", id: copy.id }, 404);

    console.log("PASS unique profile, recovery invalidates previous sessions, shared-device logout, and deletion");

    const legacy = await outsider.newPage();
    const fixture = readFileSync(resolve("scripts/fixtures/party-dd0b533.json"), "utf8");
    await legacy.goto(base + "/demo");
    await legacy.evaluate(value => localStorage.setItem("persist:root", value), fixture);
    await legacy.goto(base);
    await legacy.getByRole("button", { name: /Parti folytatása · Régi piros/ }).click();
    await legacy.getByRole("button", { name: "Megfejtés felfedése" }).click();
    await legacy.getByRole("button", { name: "Következő kör" }).click();
    // redux-persist writes shortly after the action; reloading at once could beat it.
    await legacy.waitForFunction(() => JSON.parse(JSON.parse(localStorage.getItem("persist:root")!).game).currentTeamId === "1");
    await legacy.reload();
    const current = await legacy.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem("persist:root")!).game));
    assert.equal(current.currentTeamId, "1");
    assert.equal(current.teams[0].cards.length, 2);
    console.log("PASS actual pre-phase reducer save, placed guess and steal, next round and refresh");
  } finally {
    await browser?.close();
    app?.kill();
    if (app && app.exitCode === null && app.signalCode === null) await Promise.race([once(app, "exit"), delay(3000)]);
    inbox.close();
    await sql.end();
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
