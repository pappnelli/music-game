import assert from "node:assert/strict";
import type { Browser, BrowserContext, Page } from "playwright-core";
import type { PlayerHistory } from "../src/lib/historyTypes";
import type { RoomView } from "../src/lib/roomTypes";

type Post = (ctx: BrowserContext, route: string, data: object, status?: number) => Promise<unknown>;

export async function readHistory(ctx: BrowserContext, base: string) {
  const response = await ctx.request.get(base + "/api/player/history");
  assert.equal(response.status(), 200, await response.text());
  return await response.json() as PlayerHistory;
}

/** A signed-in owner hosts a shared-screen party and a room; both land in their history exactly once. */
export async function testHostedHistory(browser: Browser, owner: BrowserContext, base: string, post: Post, deck: string, deckName: string) {
  const party = await owner.newPage();
  await party.goto(base + "/setup?pakli=" + deck);
  for (const team of ["Alfa", "Béta"]) {
    await party.getByRole("textbox", { name: "Új csapat neve" }).fill(team);
    await party.getByRole("button", { name: "Csapat hozzáadása" }).click();
  }
  await party.getByRole("button", { name: "Játék indítása" }).click();
  await party.waitForURL(/\/game(?:\?|$)/);
  // Five songs: two starting cards and three rounds, then the deck runs out.
  for (let round = 0; round < 3; round++) {
    await party.getByRole("button", { name: /Place card|Place here|helyez/i }).first().click();
    await party.getByRole("button", { name: "Megfejtés felfedése" }).click();
    // Only the last round ends the party and sends the result.
    const saved = round === 2 ? party.waitForResponse(r => r.url().endsWith("/api/player/history")) : undefined;
    await party.getByRole("button", { name: "Következő kör" }).click();
    if (saved) assert.equal((await saved).status(), 200);
  }
  await party.waitForURL(/\/end$/);
  await party.reload();
  await party.close();
  const afterParty = (await readHistory(owner, base)).entries.filter(e => e.kind === "party");
  assert.equal(afterParty.length, 1);
  assert.equal(afterParty[0].deckName, deckName);
  assert.equal(afterParty[0].score, undefined);
  assert.deepEqual(afterParty[0].teams?.map(t => t.name), ["Alfa", "Béta"]);

  const phones = [await browser.newContext({ locale: "hu-HU" }), await browser.newContext({ locale: "hu-HU" })];
  const room = await post(owner, "rooms", { rules: { deck: "warmup", genre: ["Klasszikus", "Ragtime"], yearStart: 1700, yearEnd: 2026,
    songsPerYear: null, startingTokens: 1, winCondition: 2, musicMode: "qr", finalRoundRule: "instant" } }) as { id: string };
  const path = "rooms/" + room.id;
  const view = async (ctx: BrowserContext) => await (await ctx.request.get(base + "/api/" + path)).json() as RoomView;
  for (const [i, phone] of phones.entries())
    await post(phone, path, { action: "join", team: { name: ["Egy", "Kettő"][i], color: `var(--team-${["red", "blue"][i]})` } });
  const command = async (ctx: BrowserContext, action: string, extra: object = {}) => {
    const { round, revision } = await view(owner);
    return await post(ctx, path, { action, round, revision, ...extra }) as RoomView;
  };
  let state = await command(owner, "start");
  for (let round = 0; state.status === "playing" && round < 10; round++) {
    const active = (await view(phones[0])).teamId === state.currentTeamId ? phones[0] : phones[1];
    await command(active, "place", { position: 0 });
    await command(owner, "reveal");
    state = await command(owner, "next");
  }
  assert.equal(state.status, "finished");
  const rooms = (await readHistory(owner, base)).entries.filter(e => e.kind === "room");
  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].id, room.id);
  assert.deepEqual(rooms[0].teams?.map(t => t.name), ["Egy", "Kettő"]);
  await Promise.all(phones.map(phone => phone.close()));
}

export async function checkProfileHistory(page: Page, base: string) {
  await page.goto(base + "/profil");
  await page.getByRole("heading", { name: "Statisztika és előzmények" }).waitFor();
  await page.getByRole("list", { name: "Játékelőzmények" }).waitFor();
  await page.getByText("Saját játékok", { exact: true }).waitFor();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "The history fits the viewport");
}
