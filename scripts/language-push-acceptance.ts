// Language choice, localized API text and Web Push, against the production build.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { generateKeyPairSync } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import type { Browser, BrowserContext } from "playwright-core";
import type postgres from "postgres";

const keyPair = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = keyPair.privateKey.export({ format: "jwk" });
const publicKey = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, "base64url"), Buffer.from(jwk.y!, "base64url")]).toString("base64url");
export const pushOrigin = "http://127.0.0.1:" + (process.env.TEST_PUSH_PORT ?? "26317");

/** Environment for the app under test: a throw-away VAPID key pair and the local push capture address. */
export const pushEnv = {
  VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: jwk.d!, VAPID_SUBJECT: "mailto:test@example.test", PUSH_TEST_ORIGIN: pushOrigin,
};

export async function testLanguageAndPush(browser: Browser, base: string, owner: BrowserContext,
  sql: postgres.Sql, post: (ctx: BrowserContext, route: string, data: object, status?: number) => Promise<unknown>) {
  // --- language ---
  const visitor = await browser.newContext({ locale: "en-US" });
  const page = await visitor.newPage();
  await page.goto(base + "/");
  await page.getByText("Start a party").waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await page.title(), "Music Game");
  await page.goto(base + "/adatvedelem");
  assert.equal(await page.title(), "Privacy notice | Music Game");
  await page.goto(base + "/");
  await page.goto(base + "/beallitasok");
  await page.getByRole("radio", { name: "Magyar" }).check({ force: true });
  await page.getByRole("heading", { name: "Nyelv" }).waitFor();
  await page.goto(base + "/");
  await page.getByText("Parti indítása").waitFor();
  assert.equal(await page.locator("html").getAttribute("lang"), "hu");
  assert.equal((await visitor.cookies()).find(c => c.name === "mg_lang")?.value, "hu");
  await page.reload();
  await page.getByText("Parti indítása").waitFor();
  await page.goto(base + "/beallitasok");
  await page.getByRole("radio", { name: "English" }).check({ force: true });
  await page.getByRole("heading", { name: "Language" }).waitFor();
  await page.goto(base + "/sugo");
  await page.getByRole("heading", { name: "How to play" }).first().waitFor();

  const anonymous = await browser.newContext({ locale: "hu-HU" });
  const english = { "Accept-Language": "en-GB,en;q=0.8" };
  const hungarian = { "Accept-Language": "hu-HU,hu;q=0.9" };
  const refusedEnglish = await anonymous.request.get(base + "/api/friends", { headers: english });
  assert.equal(refusedEnglish.status(), 401);
  assert.equal((await refusedEnglish.json()).error, "Sign in to your player profile.");
  assert.equal((await (await anonymous.request.get(base + "/api/friends", { headers: hungarian })).json()).error, "Jelentkezz be a játékprofilodba.");
  const manifest = await (await anonymous.request.get(base + "/manifest.webmanifest", { headers: english })).json();
  assert.equal(manifest.lang, "en");
  assert.equal(manifest.description, "A music timeline game for one player or teams.");
  const preview = await anonymous.request.get(base + "/opengraph-image", { headers: english });
  assert.equal(preview.status(), 200);
  assert.equal(preview.headers()["content-type"], "image/png");
  await anonymous.close();
  await visitor.close();
  console.log("PASS language: browser preference, the switch, cookie, page titles, API text, manifest and share image");

  // --- web push ---
  const received: { path: string; authorization?: string; length: number }[] = [];
  const gone = "/push/gone";
  const capture = createServer((request, response) => {
    let length = 0;
    request.on("data", chunk => { length += chunk.length; });
    request.on("end", () => {
      received.push({ path: request.url ?? "", authorization: request.headers.authorization, length });
      response.writeHead(request.url === gone ? 410 : 201).end();
    });
  });
  await new Promise<void>((ok, fail) => { capture.once("error", fail); capture.listen(Number(new URL(pushOrigin).port), "127.0.0.1", ok); });
  try {
    const config = await (await owner.request.get(base + "/api/push")).json();
    assert.equal(config.publicKey, publicKey);
    const subscribe = (endpoint: string, status = 200) => post(owner, "push", { action: "subscribe", endpoint }, status);
    const state = async (endpoint: string) => ((await post(owner, "push", { action: "status", endpoint })) as { subscribed: boolean }).subscribed;
    await subscribe("https://attacker.example/push", 400);
    await subscribe("http://169.254.169.254/latest", 400);
    const live = pushOrigin + "/push/live";
    await subscribe(live);
    await subscribe(pushOrigin + gone);
    assert.equal(await state(live), true);
    const anonymousStatus = await owner.request.post(base + "/api/push", { data: { action: "status", endpoint: live },
      headers: { Origin: "https://evil.example" } });
    assert.equal(anonymousStatus.status(), 403);

    const [{ id: playerId }] = await sql`select "player" as id from push_subscriptions where endpoint = ${live}`;
    process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
    Object.assign(process.env, pushEnv);
    const { pushToPlayer } = await import("../src/lib/server/push");
    await pushToPlayer(playerId);
    const delivered = received.filter(r => r.path === "/push/live");
    assert.equal(delivered.length, 1);
    assert.equal(delivered[0].length, 0, "a push carries no data");
    assert.match(delivered[0].authorization ?? "", /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
    assert.ok(delivered[0].authorization!.endsWith("k=" + publicKey));
    assert.equal((await sql`select 1 from push_subscriptions where endpoint = ${pushOrigin + gone}`).length, 0, "a gone endpoint is removed");
    assert.equal(await state(live), true);

    // The text is asked from the app when the push arrives, in the language of that request.
    const notice = async (headers: Record<string, string>) => (await (await owner.request.get(base + "/api/push/latest", { headers })).json()).notice;
    const anyNotice = await notice(english);
    assert.equal(anyNotice.title, "Music Game");
    assert.ok(typeof anyNotice.body === "string" && anyNotice.body.length > 0);
    assert.notEqual((await notice(hungarian)).body, anyNotice.body);
    assert.ok(!JSON.stringify(anyNotice).includes("@"));

    // Ending the sign-in or letting it expire removes or silences the registration.
    const [{ session }] = await sql`select session from push_subscriptions where endpoint = ${live}`;
    await sql`update player_sessions set expires = now() - interval '1 minute' where digest = ${session}`;
    await pushToPlayer(playerId);
    assert.equal(received.filter(r => r.path === "/push/live").length, 1, "an expired sign-in gets no push");
    await sql`update player_sessions set expires = now() + interval '30 days' where digest = ${session}`;
    await assert.rejects(sql.begin(async tx => {
      await tx`delete from player_sessions where digest = ${session}`;
      assert.equal((await tx`select 1 from push_subscriptions where endpoint = ${live}`).length, 0);
      throw new Error("rollback");
    }), /rollback/);
    assert.equal(await state(live), true, "the rollback kept the sign-in");

    await post(owner, "push", { action: "unsubscribe", endpoint: live });
    assert.equal(await state(live), false);
    await delay(50);
    console.log("PASS web push: allowed hosts only, VAPID-signed empty push, text asked in the request language, gone endpoints, expired and ended sign-ins");
  } finally {
    capture.close();
  }
}
