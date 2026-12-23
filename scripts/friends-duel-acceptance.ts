import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { Sql } from "postgres";
import type { Page } from "playwright-core";
import type { DuelResult, DuelSummary, DuelView } from "../src/lib/duelTypes";
import type { FriendsView } from "../src/lib/friendTypes";
import type { PlayerHome } from "../src/lib/playerTypes";
import { warmupDeck } from "../src/lib/warmupDeck";
import { choose, openNotifications } from "./ui-helpers";

/**
 * Only catalogue songs can be corrected, and the app under test plays those in a duel only with
 * Spotify switched on, so the server's own functions are called here, against the test database.
 */
export async function testDuelRematch(sql: Sql) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const spotify = process.env.ENABLE_SOLO_SPOTIFY_CATALOG;
  process.env.ENABLE_SOLO_SPOTIFY_CATALOG = "true";
  try {
    const { db } = await import("../src/db");
    const { prepareDuel, rematchDuel } = await import("../src/lib/server/musicDuel");
    const { createDeck } = await import("../src/lib/server/deckAccess");
    const suffix = randomUUID().slice(0, 8);
    const ids = ["a", "b"].map(name => "duel-" + suffix + "-" + name);
    await sql`insert into songs ${sql(ids.map((id, i) => ({
      id, artist: "Párbaj " + suffix, title: id, year: 1981 + i, spotify_id: "A".repeat(22),
    })))}`;
    const [first, second] = (await sql`insert into players (name, email, email_verified)
      values (${"Egy " + suffix}, ${"one-" + suffix + "@example.test"}, true),
        (${"Kettő " + suffix}, ${"two-" + suffix + "@example.test"}, true) returning id`).map(row => row.id as string).sort();
    await sql`insert into friend_pairs (first, second, requester, accepted) values (${first}, ${second}, ${first}, true)`;
    const { id: deck } = await db.transaction(tx => createDeck(tx, first, { name: "Javítás", label: "secondary", description: "",
      entries: ids.map(id => ({ id, memory: "Emlék " + id })) }));
    await sql`update player_decks set friends_shared = true where id = ${deck}`;
    const opened = await db.transaction(tx => prepareDuel(tx, first, { action: "create", deck, opponent: second, version: 1, length: 2 }));
    assert("duel" in opened && opened.duel);
    const old = opened.duel.id;
    await sql`update music_duel_runs set result = ${JSON.stringify({ score: 0, length: 2, finishedAt: new Date().toISOString() })}::jsonb where duel = ${old}`;
    await sql`update songs set year = 2003, spotify_id = ${"B".repeat(22)} where id = ${ids[0]}`;
    const again = await db.transaction(tx => rematchDuel(tx, second, old));
    const [{ snapshot }] = await sql`select snapshot from music_duels where id = ${again.duel.id}`;
    const song = snapshot.songs.find((s: { id: string }) => s.id === ids[0]);
    assert.deepEqual([song.year, song.spotifyId, song.memory], [2003, "B".repeat(22), "Emlék " + ids[0]]);
    assert.deepEqual(snapshot.anchors, [1980, 2010]);
    const [{ snapshot: before }] = await sql`select snapshot from music_duels where id = ${old}`;
    assert.deepEqual(before.anchors, [1980, 1990]);
    console.log("PASS duel rematch deals the corrected year and recording, with new anchors; the finished duel keeps its own");
  } finally {
    if (spotify === undefined) delete process.env.ENABLE_SOLO_SPOTIFY_CATALOG;
    else process.env.ENABLE_SOLO_SPOTIFY_CATALOG = spotify;
  }
}

export async function testFriendsAndDuel(a: Page, b: Page, outsider: Page, base: string,
  sender: string, recipient: string, senderEmail: string, recipientEmail: string, rejectedMail: () => number) {
  async function api<T>(page: Page, path: string, body?: object, status = 200): Promise<T> {
    const response = body
      ? await page.request.post(base + "/api/" + path, { data: body, headers: { Origin: base } })
      : await page.request.get(base + "/api/" + path);
    assert.equal(response.status(), status, `${path} ${JSON.stringify(body)} ${await response.text()}`);
    return response.json();
  }

  const rejectedBefore = rejectedMail();
  await a.goto(base + "/baratok");
  await a.getByLabel("E-mail-cím vagy meghívólink").fill(recipientEmail.toUpperCase());
  await a.getByRole("button", { name: "Jelölés küldése", exact: true }).click();
  await a.getByText("Ha ehhez a címhez elérhető profil tartozik, feldolgoztuk a jelölést.").waitFor();
  for (let i = 0; i < 50 && rejectedMail() === rejectedBefore; i++) await delay(50);
  assert.equal(rejectedMail(), rejectedBefore + 1);
  const [incoming, outgoing] = await Promise.all([api<FriendsView>(b, "friends"), api<FriendsView>(a, "friends")]);
  assert.deepEqual(incoming.incoming.map(f => f.name), [sender]);
  assert.deepEqual(outgoing.outgoing.map(f => f.name), [recipient]);
  const senderId = incoming.incoming[0].id;
  const recipientId = outgoing.outgoing[0].id;
  assert.deepEqual(await api(a, "friends", { action: "send", target: { email: recipientEmail } }), { status: "received" });
  assert.equal(rejectedMail(), rejectedBefore + 1);
  await a.getByRole("button", { name: "Visszavonás", exact: true }).click();
  await a.getByText("Nincs kimenő jelölés.").waitFor();
  assert.equal((await api<FriendsView>(b, "friends")).incoming.length, 0);
  const oldInvite = await api<{ token: string }>(a, "friends", { action: "invite" });
  await a.getByRole("button", { name: "Saját meghívólink létrehozása" }).click();
  const link = await a.getByLabel("Saját meghívólink", { exact: true }).inputValue();
  await api(b, "friends", { action: "send", target: oldInvite }, 404);
  await b.goto(link);
  await b.getByRole("button", { name: "Jelölés küldése a meghívóval" }).click();
  await b.getByText("Elküldted a jelölést.").waitFor();
  await a.getByRole("button", { name: "Listák frissítése" }).click();
  await a.getByRole("button", { name: "Elfogadás" }).click();
  await a.getByText(`${recipient} mostantól a barátod.`).waitFor();
  assert.equal((await api<FriendsView>(b, "friends")).friends[0].id, senderId);
  await api(a, "friends", { action: "revokeInvite" });
  await api(b, "friends", { action: "send", target: { token: new URL(link).hash.split("=")[1] } }, 404);
  console.log("PASS friend request by e-mail and invite, Resend rejection, incoming/outgoing, duplicate, withdrawal and acceptance");

  const content = { name: "Párbaj próba", label: "secondary", description: "", entries: warmupDeck.map(s => ({ id: s.id, memory: "Emlék " + s.id })) };
  const { id: deck } = await api<{ id: string }>(a, "decks", { action: "create", content });
  await api(b, "decks", { action: "view", id: deck }, 404);
  const deckPage = await a.context().newPage();
  await deckPage.goto(base + "/paklik?id=" + deck);
  await deckPage.getByLabel("Megosztás az elfogadott barátaimmal").click();
  await deckPage.getByRole("checkbox", { name: "Megosztás az elfogadott barátaimmal", checked: true }).waitFor();
  await b.goto(base + "/paklik");
  await b.getByRole("heading", { name: "Barátoktól" }).waitFor();
  await b.getByRole("link", { name: content.name }).waitFor();
  const mailsBeforeDuel = rejectedMail();
  const options = await api<{ available: number; version: number }>(a, "duels", { action: "options", deck, opponent: recipientId });
  assert.deepEqual(options, { available: 5, version: 1 });
  const create = { action: "create", deck, opponent: recipientId, version: options.version, length: options.available };
  await api(a, "duels", { ...create, length: 6 }, 400);
  assert.deepEqual(await api(a, "duels"), []);
  await a.getByRole("link", { name: "Kihívás", exact: true }).click();
  await a.waitForURL(/zeneparbaj\?barat=/);
  await a.getByRole("heading", { name: "Új kihívás" }).waitFor();
  await choose(a.getByRole("combobox", { name: /^Lejátszási lista/ }), deck);
  assert.equal(await a.getByLabel("Dalok száma").getAttribute("max"), "5");
  await a.getByLabel("Dalok száma").fill("5");
  await a.getByRole("button", { name: "Kihívás küldése" }).click();
  await a.waitForURL(/zeneparbaj\?id=/);
  await a.getByRole("heading", { name: "1. dal / 5" }).waitFor();
  const id = new URL(a.url()).searchParams.get("id")!;
  const path = "duels?id=" + id;
  const first = await api<DuelView>(a, path);
  assert.equal(rejectedMail(), mailsBeforeDuel, "Duel mail is off by default");
  await b.goto(base + "/beallitasok");
  await openNotifications(b);
  const duelMail = b.getByRole("switch", { name: "Új zenepárbaj" });
  assert.equal(await duelMail.getAttribute("aria-checked"), "false");
  assert.equal(await b.getByRole("switch", { name: "Barátjelölés" }).getAttribute("aria-checked"), "true");
  await duelMail.click();
  await b.getByText("Az értesítési beállítást elmentettük.").waitFor();
  await b.reload();
  await openNotifications(b);
  await b.getByRole("switch", { name: "Új zenepárbaj", checked: true }).waitFor();
  await api(a, "duels", { ...create, length: 1 });
  assert.equal(rejectedMail(), mailsBeforeDuel + 1);
  await api(b, "player/mail", { friends: true, duels: false });
  await api(a, "player/mail", { friends: false, duels: false });
  await api(outsider, path, undefined, 401);
  await api(a, "duels", { action: "submit", id }, 409);
  await api(a, "decks", { action: "save", id: deck, version: 1, content: {
    ...content, name: "Új verzió", entries: [...content.entries].reverse().slice(1),
  } });
  await api(a, "duels", create, 409);

  async function play(page: Page, perfect: boolean) {
    const order = [];
    for (let round = 0; round < options.available; round++) {
      const view = await api<DuelView>(page, path);
      const game = view.game!;
      assert.equal(view.challenge?.name, content.name);
      assert.equal(view.challenge?.played, round);
      assert.equal(game.version, 1);
      assert.deepEqual(game.anchors, first.game?.anchors);
      assert.deepEqual(game.scoring, first.game?.scoring);
      assert.equal(game.opponentResult, undefined);
      assert(game.rounds.every(row => row.theirs === undefined));
      const song = warmupDeck.find(s => s.audioSrc === game.audio?.src);
      assert.ok(song);
      order.push(song.id);
      const position = perfect ? game.timeline.filter(year => year < song.year).length : 0;
      if (round === 0) {
        await page.getByRole("group", { name: "Idővonal" }).locator('[data-slot-index="' + position + '"] [data-slot-plus]').click();
        await page.getByRole("button", { name: "Megfejtés felfedése" }).click();
        await page.getByRole("heading", { name: "2. dal / 5" }).waitFor();
        await api(page, "duels", { action: "guess", id, round, position });
        await api(page, "duels", { action: "guess", id, round, position: position + 1 }, 409);
      } else {
        await api(page, "duels", { action: "guess", id, round, position });
      }
    }
    const beforeSubmit = await api<DuelView>(page, path);
    assert.equal(beforeSubmit.result, null);
    assert.equal(beforeSubmit.game?.opponentResult, undefined);
    assert(beforeSubmit.game?.rounds.every(row => row.theirs === undefined));
    return order;
  }

  const orderA = await play(a, true);
  await a.reload();
  await a.getByRole("heading", { name: "Minden dalra tippeltél" }).waitFor();
  const submit = { action: "submit", id };
  const [resultA, retryA] = await Promise.all([api<DuelResult>(a, "duels", submit), api<DuelResult>(a, "duels", submit)]);
  assert.deepEqual(resultA, retryA);
  assert.equal(resultA.score, options.available);
  await b.goto(base + "/zeneparbaj");
  await b.locator(`a[href="/zeneparbaj?id=${id}"]`).click();
  await b.getByRole("heading", { name: "1. dal / 5" }).waitFor();
  assert(await b.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "The mobile round fits the viewport");
  const orderB = await play(b, false);
  assert.deepEqual(orderA, orderB);
  assert.equal(new Set(orderB).size, options.available);
  await b.reload();
  await b.getByRole("button", { name: "Eredmény beküldése" }).click();
  await b.getByRole("heading", { name: "Tippek dalonként" }).waitFor();
  const doneB = await api<DuelView>(b, path);
  assert.equal(doneB.result?.score, 0);
  assert.equal(doneB.game?.opponentResult?.score, 5);
  assert(doneB.game?.rounds.every(row => row.theirs?.correct && !row.mine.correct));
  assert.notEqual(doneB.result?.finishedAt, resultA.finishedAt);
  assert.deepEqual(await api(b, "duels", submit), doneB.result);
  await a.reload();
  await a.getByRole("heading", { name: "Tippek dalonként" }).waitFor();
  console.log("PASS separate sessions, maximum length, frozen version/order/anchors/scoring, opponent spoiler gate, parallel result retry and round comparison");

  const nextOptions = await api<{ version: number }>(a, "duels", { action: "options", deck, opponent: recipientId });
  const pending = await api<{ id: string }>(a, "duels", { ...create, version: nextOptions.version, length: 1 });
  await b.goto(base + "/baratok");
  // The removal leaves at once on screen, but reaches the server only when the undo time is over.
  const removed = b.waitForResponse(r => r.url().endsWith("/api/friends") && r.request().method() === "POST");
  await b.getByRole("button", { name: "Barátság törlése" }).click();
  await b.getByText("Még nincs elfogadott barátod.").waitFor();
  assert.equal((await api<FriendsView>(b, "friends")).friends.length, 1);
  assert.equal((await removed).status(), 200);
  await api(b, "decks", { action: "view", id: deck }, 404);
  await api(b, "decks", { action: "start", id: deck, version: 2, mode: "party" }, 404);
  assert((await api<PlayerHome>(b, "player")).decks.every(d => d.id !== deck));
  await api(b, "duels?id=" + pending.id, undefined, 404);
  assert.deepEqual(await api(a, path), { id, result: resultA });
  await api(a, "duels", { ...create, version: nextOptions.version, length: 1 }, 404);

  const mailsBeforeOptOut = rejectedMail();
  await api(b, "friends", { action: "send", target: { email: senderEmail } });
  assert.equal(rejectedMail(), mailsBeforeOptOut, "No mail after the recipient switched it off");
  await api(a, "friends", { action: "accept", id: recipientId });
  const grant = await api<{ token: string }>(a, "decks", { action: "share", id: deck });
  await api(b, "decks", { action: "join", id: deck, token: grant.token });
  await api(b, "friends", { action: "block", id: senderId });
  await api(a, "friends", { action: "send", target: { email: recipientEmail } });
  await api(b, "decks", { action: "join", id: deck, token: grant.token }, 404);
  await api(b, "duels", { action: "guess", id: pending.id, round: 0, position: 0 }, 404);
  assert((await api<DuelSummary[]>(b, "duels")).every(d => !d.challenge));
  assert.deepEqual(await api(b, path), { id, result: doneB.result });
  assert.deepEqual(await api(a, "duels", submit), resultA);
  await api(b, "friends", { action: "unblock", id: senderId });
  assert.equal((await api<FriendsView>(a, "friends")).friends.length, 0);
  for (let i = 0; i < 7; i++) await api(a, "friends", { action: "send", target: { email: `unknown-${i}@example.test` } });
  await api(a, "friends", { action: "send", target: { email: recipientEmail } }, 429);
  await deckPage.close();
  console.log("PASS removal and block revoke shelf/deck/duel access, block overrides deck links, own score persists, unblock requires a new request, rate limit");
}
