import assert from "node:assert/strict";
import type { Browser, BrowserContext } from "playwright-core";
import type { Sql } from "postgres";

/** Runs after the song report checks, which register the head administrator (`adminEmail`). */
export async function testAdmins(browser: Browser, base: string, sql: Sql, adminEmail: string, suffix: string) {
  const contexts: BrowserContext[] = [];
  async function signIn(email: string, password: string, ip: number, register: boolean) {
    const ctx = await browser.newContext({ locale: "hu-HU", extraHTTPHeaders: { "x-forwarded-for": "127.0.1." + ip } });
    contexts.push(ctx);
    const account = (path: string, data: object) => ctx.request.post(base + "/api/jatekos-auth/" + path, { data, headers: { Origin: base } });
    if (register) {
      assert((await account("sign-up/email", { email, password, name: "Admin próba " + ip, callbackURL: "/profil" })).ok());
      await sql`update players set email_verified = true where email = ${email}`;
    }
    assert((await account("sign-in/email", { email, password })).ok());
    const [{ id, handle }] = await sql`select id, handle from players where email = ${email}`;
    return { ctx, account, id: id as string, handle: handle as string, email };
  }
  type Person = Awaited<ReturnType<typeof signIn>>;
  const change = (who: Person, data: object, origin = base) => who.ctx.request.post(base + "/api/backstage/admins", { data, headers: { Origin: origin } });
  const access = async (who: Person) => (await who.ctx.request.get(base + "/api/backstage/admins")).status();
  const password = "Music game admin password 1";
  try {
    const head = await signIn(adminEmail, "Music game editor password 1", 1, false);
    const byMail = await signIn("admin-mail-" + suffix + "@example.test", password, 2, true);
    const byHandle = await signIn("admin-handle-" + suffix + "@example.test", password, 3, true);
    const friend = await signIn("admin-friend-" + suffix + "@example.test", password, 4, true);

    assert.equal(await access(byMail), 401);
    assert.equal((await change(byMail, { action: "add", target: { id: byMail.id } })).status(), 401);
    assert.equal((await change(head, { action: "add", target: { id: byMail.id } }, "http://evil.test")).status(), 403);
    assert.equal((await change(head, { action: "add", target: { email: "nobody-" + suffix + "@example.test" } })).status(), 404);

    assert((await change(head, { action: "add", target: { email: byMail.email.toUpperCase() } })).ok());
    assert.equal(await access(byMail), 200);
    assert((await byMail.ctx.request.get(base + "/api/backstage/songs")).ok());
    assert((await change(byMail, { action: "add", target: { handle: "@" + byHandle.handle } })).ok());
    assert.equal(await access(byHandle), 200);

    const [first, second] = [head.id, friend.id].sort();
    await sql`insert into friend_pairs (first, second, requester, accepted) values (${first}, ${second}, ${head.id}, true)`;
    const view = await (await head.ctx.request.get(base + "/api/backstage/admins")).json();
    assert.deepEqual(view.friends.map((f: { id: string }) => f.id), [friend.id]);
    assert(!JSON.stringify(view).includes("@example.test"), "no e-mail address leaves the server");
    assert.equal(view.admins[0].id, head.id);
    assert.equal(view.admins[0].head, true);

    const refused = await change(byMail, { action: "remove", id: head.id });
    assert.equal(refused.status(), 403);
    assert.equal(await access(head), 200);
    const deletion = await head.account("delete-user", { password: "Music game editor password 1" });
    assert.equal(deletion.status(), 403);
    assert.equal((await deletion.json()).code, "HEAD_ADMIN");
    assert.equal((await sql`select 1 from players where id = ${head.id}`).length, 1);

    assert((await change(byMail, { action: "remove", id: byHandle.id })).ok());
    assert.equal(await access(byHandle), 401);
    assert.deepEqual(await (await change(byMail, { action: "remove", id: byMail.id })).json(), { left: true });
    assert.equal(await access(byMail), 401);

    const page = await head.ctx.newPage();
    await page.goto(base + "/backstage/admins");
    await page.getByText("Főadmin", { exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Eltávolítás" }).count(), 0);
    await page.getByRole("button", { name: "Adminná teszem" }).last().click();
    await page.getByText(/mostantól admin/).waitFor();
    assert.equal(await access(friend), 200);
    await page.getByRole("button", { name: "Eltávolítás" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Eltávolítás" }).click();
    await page.getByText(/már nem admin/).waitFor();
    assert.equal(await access(friend), 401);
    await page.getByLabel("@azonosító vagy e-mail-cím").fill("@" + byMail.handle);
    await page.locator("form").getByRole("button", { name: "Adminná teszem" }).click();
    await page.getByText("Az új admin mentve.").waitFor();
    assert.equal(await access(byMail), 200);
    if (process.env.ADMIN_CAPTURE_DIR) {
      await page.reload();
      await page.getByText("Főadmin", { exact: true }).waitFor();
      await page.waitForTimeout(800);
      await page.screenshot({ path: process.env.ADMIN_CAPTURE_DIR + "/admins-desktop.png" });
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(800);
      await page.screenshot({ path: process.env.ADMIN_CAPTURE_DIR + "/admins-mobile.png" });
    }
    console.log("PASS admins added by e-mail, handle and friend, removed, self-removal, head admin cannot be removed or deleted, outsiders denied");
  } finally {
    for (const ctx of contexts) await ctx.close();
  }
}
