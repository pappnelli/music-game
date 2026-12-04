import assert from "node:assert/strict";
import type { Browser } from "playwright-core";
import type { Sql } from "postgres";

export async function testSongReports(browser: Browser, base: string, sql: Sql, adminEmail: string, suffix: string) {
  const artist = "Katalóguspróba " + suffix;
  const ids = Array.from({ length: 5 }, (_, index) => "report-" + suffix + "-" + index);
  const track = "A".repeat(22);
  const correctedTrack = "B".repeat(22);
  const genre = "Minta " + suffix;
  await sql`insert into songs ${sql(ids.map((id, index) => ({
    id, artist, title: "Mintadal " + index, year: 1980, genres: [genre], spotify_id: track,
  })))}`;
  const player = await browser.newContext({ locale: "hu-HU", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const editor = await browser.newContext({ locale: "hu-HU", extraHTTPHeaders: { "x-forwarded-for": "127.0.0.41" } });
  try {
    const game = await player.newPage();
    await game.goto(base + "/setup");
    const catalogResponse = await player.request.get(base + "/api/songs");
    assert(catalogResponse.ok());
    const genres = new Set<string>((await catalogResponse.json()).flatMap((song: { genres: string[] }) => song.genres));
    // A phone keeps the music settings in a sheet behind their summary row.
    await game.getByRole("button", { name: /^Zene/ }).tap();
    await game.getByRole("button", { name: genre, exact: true }).waitFor();
    for (const other of genres) {
      if (other !== genre) await game.getByRole("button", { name: other, exact: true }).tap();
    }
    await game.getByRole("button", { name: "Kész", exact: true }).tap();
    for (const name of ["Nagyon hosszú csapatnév a mobilos idővonal próbájához", "Második csapat"]) {
      await game.getByLabel("Új csapat neve").fill(name);
      await game.getByRole("button", { name: "Csapat hozzáadása" }).tap();
    }
    await game.getByRole("button", { name: "Játék indítása" }).tap();
    await game.waitForURL(/\/game$/);
    await game.getByRole("button", { name: /Helyezd ide:/ }).first().tap();
    await game.getByRole("button", { name: "Megfejtés felfedése" }).tap();
    await game.getByRole("button", { name: "Felvételi hiba jelzése" }).tap();
    const reason = "A koncertkiadás éve 1981. " + suffix;
    await game.getByLabel("Indoklás").fill(reason);
    await game.getByRole("button", { name: "Jelzés küldése" }).tap();
    await game.getByText("Köszönjük! A szerkesztő megkapta a jelzést.").waitFor();
    const saved = async () => game.evaluate(() => JSON.parse(JSON.parse(localStorage.getItem("persist:root")!).game));
    const started = await saved();
    const target = started.currentSong.id;
    assert(ids.includes(target));
    assert.equal((await player.request.get(base + "/api/backstage/reports")).status(), 401);
    assert.equal((await player.request.patch(base + "/api/backstage/reports", { data: {}, headers: { Origin: base } })).status(), 401);
    // The editor is an ordinary profile whose confirmed address is listed in ADMIN_EMAILS.
    const password = "Music game editor password 1";
    const account = (path: string, data: object) => editor.request.post(base + "/api/jatekos-auth/" + path, { data, headers: { Origin: base } });
    assert((await account("sign-up/email", { email: adminEmail, password, name: "Szerkesztő", callbackURL: "/profil" })).ok());
    await sql`update players set email_verified = true where email = ${adminEmail}`;
    assert((await account("sign-in/email", { email: adminEmail, password })).ok());
    assert.equal((await editor.request.patch(base + "/api/backstage/reports", { data: {}, headers: { Origin: "http://evil.test" } })).status(), 403);
    const review = await editor.newPage();
    await review.goto(base + "/backstage/reports");
    await review.getByText(reason).waitFor();
    await review.getByRole("link", { name: /játékban használt felvétel/ }).waitFor();
    await review.getByLabel("Helyes évszám").fill("1981");
    await review.getByRole("button", { name: "Javítás jóváhagyása" }).click();
    await review.getByText(/Javítás mentve/).waitFor();
    const nextReason = "Az eredeti felvétel azonosítója. " + suffix;
    const recordingReport = { songId: target, kind: "recording", reason: nextReason, heardYear: 1980, heardSpotifyId: track };
    for (let i = 0; i < 2; i++) assert.equal((await player.request.post(base + "/api/song-reports", { data: recordingReport })).status(), 201);
    const reports = await (await editor.request.get(base + "/api/backstage/reports")).json();
    assert.equal(reports.filter((report: { reason: string }) => report.reason === nextReason).length, 1);
    await review.reload();
    await review.getByText(nextReason).waitFor();
    await review.getByLabel("Spotify-azonosító vagy -link").fill("https://open.spotify.com/track/" + correctedTrack);
    await review.getByRole("button", { name: "Javítás jóváhagyása" }).click();
    await review.getByText(/Javítás mentve/).waitFor();
    const catalog = await (await player.request.get(base + "/api/songs")).json();
    assert.equal(catalog.find((song: { id: string }) => song.id === target).year, 1981);
    assert.equal(catalog.find((song: { id: string }) => song.id === target).spotifyId, correctedTrack);
    await game.reload();
    await game.getByRole("button", { name: "Következő kör" }).waitFor();
    assert.equal((await saved()).currentSong.year, 1980);
    assert.equal((await saved()).currentSong.spotifyId, track);
    await game.getByRole("button", { name: "Következő kör" }).tap();
    for (let i = 0; i < ids.length && !game.url().endsWith("/end"); i++) {
      const swap = game.getByRole("button", { name: "Dalcsere" });
      if (!await swap.count()) { await game.waitForURL(/\/end$/); break; }
      await swap.tap();
    }
    await game.waitForURL(/\/end$/);
    await game.getByRole("button", { name: "Visszavágó ugyanazzal a listával" }).tap();
    await game.waitForURL(/\/game$/);
    await game.getByRole("button", { name: /Helyezd ide:/ }).first().waitFor();
    await game.waitForFunction(() => JSON.parse(JSON.parse(localStorage.getItem("persist:root")!).game).status === "playing");
    const rematch = await saved();
    assert.deepEqual(rematch.deckIds.sort(), started.deckIds.sort());
    const corrected = [...rematch.usedSongs, ...rematch.songs].find((song: { id: string }) => song.id === target);
    assert.equal(corrected.year, 1981);
    assert.equal(corrected.spotifyId, correctedTrack);
    console.log("PASS mobile reveal and report, unauthorized review denied, duplicate report collapsed, editor approves year and recording, existing save preserved, new same-deck game corrected");
  } finally {
    await player.close();
    await editor.close();
    await sql`delete from song_reports where song_id in ${sql(ids)}`;
    await sql`delete from songs where id in ${sql(ids)}`;
  }
}
