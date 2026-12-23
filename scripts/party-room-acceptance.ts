import assert from "node:assert/strict";
import type { Browser, Page } from "playwright-core";
import type { RoomView } from "../src/lib/roomTypes";
import { choose } from "./ui-helpers";

export async function testPartyRoom(browser: Browser, base: string) {
  const locale = "hu-HU";
  const mobile = { locale, viewport: { width: 360, height: 800 }, isMobile: true, hasTouch: true };
  const contexts = await Promise.all([browser.newContext({ locale }), browser.newContext(mobile), browser.newContext(mobile)]);
  try {
    let host = await contexts[0].newPage();
    const [a,b] = await Promise.all(contexts.slice(1).map(ctx => ctx.newPage()));
    await host.goto(base + "/buliszoba?pakli=warmup");
    await host.getByRole("radio", { name: "Közös képernyő", checked: true }).waitFor();
    await host.getByRole("button", { name: "Tovább" }).click();
    await host.getByRole("button", { name: "Szoba megnyitása" }).click();
    await host.waitForURL(/\/buliszoba\/[0-9a-f-]+$/);
    const url = host.url(), endpoint = url.replace("/buliszoba/", "/api/rooms/");
    const read = async (page: Page): Promise<RoomView> => {
      const res = await page.request.get(endpoint);
      assert.equal(res.status(), 200);
      return res.json();
    };
    const write = (page: Page, data: object) => page.request.post(endpoint, { data, headers: { Origin: base } });
    const waitRevision = (page: Page, revision: number) =>
      page.locator('[data-testid="room-state"][data-revision="' + revision + '"]').waitFor();
    await host.getByRole("button", { name: "Játékosok meghívása" }).click();
    const invite = host.getByRole("dialog");
    await invite.getByRole("heading", { name: "Olvasd be a csatlakozáshoz" }).waitFor();
    await invite.locator("svg").first().waitFor();
    assert.equal(await invite.getByRole("link", { name: url, exact: true }).getAttribute("href"), url);
    // Signed out, the only other link leads to the profile (the friends list needs one).
    assert.equal(await invite.getByRole("link", { name: "Jelentkezz be" }).getAttribute("href"), "/profil");
    await invite.getByRole("button", { name: "Bezárás" }).click();
    for (const [i, page] of [a, b].entries()) {
      await page.goto(url);
      await page.getByLabel("Csapatnév").fill(["Piros", "Kék"][i]);
      const colors = page.getByRole("group", { name: "Csapatszín" });
      // What the first team took is shown to the second one, but cannot be chosen.
      if (i === 1) assert.equal(await colors.getByRole("button", { name: "Piros (foglalt)" }).isDisabled(), true);
      const color = colors.getByRole("button", { name: ["Piros", "Kék"][i], exact: true });
      await color.click();
      assert.equal(await color.getAttribute("aria-pressed"), "true");
      await page.getByRole("button", { name: "Csatlakozás", exact: true }).click();
      await page.getByText("Várakozás a csapatokra").waitFor();
    }
    await host.getByRole("button", { name: "Játék indítása" }).click();
    await Promise.all([host,a,b].map(p => p.getByRole("heading", { name: "1. kör · Piros" }).waitFor()));
    const initial = await read(a);
    assert.deepEqual(initial.teams.map(t => t.color), ["var(--team-red)", "var(--team-blue)"]);
    const { round } = initial;
    assert.equal((await write(b, { action: "place", round, revision: initial.revision, position: 0 })).status(), 403);
    assert.equal((await write(a, { action: "reveal", round, revision: initial.revision })).status(), 403);
    // No steal before the team on turn has guessed.
    assert.equal((await write(b, { action: "steal", round, revision: initial.revision, position: 0 })).status(), 409);
    assert.equal((await read(host)).revision, initial.revision);
    const plus = (page: Page, position: number) => page.locator('[data-slot-index="' + position + '"] [data-slot-plus]');
    await plus(a, 0).click();
    await Promise.all([a,b].map(p => waitRevision(p, initial.revision + 1)));
    const revision = initial.revision + 1;
    // The active team picks its card up again (it floats, so it never counts as "stable").
    await a.locator('[data-slot-index="0"] [role="button"]').click({ force: true });

    // Hold both UI requests until both devices have picked the same slot on the same revision:
    // one moves the card there, the other puts a steal token there.
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let waiting = 0;
    for (const page of [a,b]) await page.route(endpoint, async route => {
      if (route.request().method() === "POST") {
        assert.equal(route.request().postDataJSON().revision, revision);
        if (++waiting === 2) release();
        await gate;
      }
      await route.continue();
    });
    const statuses = await Promise.all([a,b].map(async p => {
      const response = p.waitForResponse(r => r.url() === endpoint && r.request().method() === "POST");
      await plus(p, 1).click();
      return (await response).status();
    }));
    assert.deepEqual(statuses.slice().sort(), [200,409]);
    await Promise.all([a,b].map(p => p.unroute(endpoint)));
    const after = await read(host);
    assert.equal(after.revision, revision + 1);
    const cardWon = statuses[0] === 200;
    assert.equal(after.cardPosition, cardWon ? 1 : 0);
    assert.deepEqual(after.tokens.map(t => t.position), cardWon ? [] : [1]);
    assert.equal((await write(cardWon ? a : b, { action: cardWon ? "place" : "steal", round, revision, position: 1 })).status(), 409);
    async function agree(expected: RoomView) {
      await Promise.all([host,a,b].map(p => waitRevision(p, expected.revision)));
      // What stands on the timeline. A free place a device could use holds its own hidden preview.
      const labels = await Promise.all([host,a,b].map(p => p.locator("[data-slot-index]").evaluateAll(
        slots => slots.map(slot => slot.hasAttribute("data-slot-target") ? "" : slot.textContent))));
      assert.deepEqual(labels[0], labels[1]);
      assert.deepEqual(labels[0], labels[2]);
      assert.deepEqual(labels[0].flatMap((label, index) => label ? [index] : []),
        [expected.cardPosition, ...expected.tokens.map(t => t.position)].filter(position => position !== null).sort());
      const state = (v: RoomView) => [v.revision, v.round, v.currentTeamId, v.teams, v.cardPosition, v.tokens, v.solution];
      for (const page of [host,a,b]) assert.deepEqual(state(await read(page)), state(expected));
    }
    await agree(after);
    await Promise.all([a,b].map(p => p.reload()));
    await host.close();
    host = await contexts[0].newPage();
    await host.goto(base + "/buliszoba");
    await host.getByRole("button", { name: "Vissza a szobába" }).click();
    await agree(after);
    assert.equal((await read(host)).host, true);
    console.log("PASS shared display + two mobile browsers: simultaneous slot, HTTP 200/409, replay, roles, reload and host return");

    // The second phone steals the free place, or takes back the token that just won the race.
    const offline = a, online = b;
    await offline.context().setOffline(true);
    await offline.getByRole("status").filter({ hasText: "Kapcsolódás" }).waitFor();
    if (cardWon) await plus(online, 0).click();
    else await online.getByRole("button", { name: "Visszavétel" }).click();
    await waitRevision(online, after.revision + 1);
    assert.equal(await offline.getByTestId("room-state").getAttribute("data-revision"), String(after.revision));
    await offline.context().setOffline(false);
    await agree(await read(host));
    await host.getByRole("button", { name: "Felfedés" }).click();
    await host.getByText("Felfedett kör").waitFor();
    const reveal = await read(a);
    assert.ok(reveal.solution);
    assert.equal((await write(a, { action: "withdraw", round, revision: reveal.revision })).status(), 409);
    await choose(host.getByLabel("Bónusztoken"), initial.teamId!);
    await host.getByRole("button", { name: "Következő kör" }).click();
    await host.getByRole("heading", { name: "2. kör · Kék" }).waitFor();
    const next = await read(host);
    assert.equal((await write(b, { action: "place", round, revision: next.revision, position: 0 })).status(), 409);
    await agree(next);
    console.log("PASS offline catch-up in original round, reveal, bonus, turn rotation and stale-round rejection");
  } finally { await Promise.all(contexts.map(ctx => ctx.close())); }
}
