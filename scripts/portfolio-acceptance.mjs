import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";

const base = "http://127.0.0.1:" + (process.env.TEST_APP_PORT ?? "3317");
const capture = process.env.PORTFOLIO_CAPTURE_DIR;
if (capture) await mkdir(capture, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROMIUM_PATH,
  channel: process.env.TEST_CHROMIUM_PATH ? undefined : "chrome",
});
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
    colorScheme: "light",
  });
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  async function frame(name) {
    if (capture) {
      await page.evaluate(() => document.fonts.ready.then(() => true));
      await page.screenshot({ path: join(capture, name + ".png"), animations: "disabled" });
    }
  }
  async function noOverflow() {
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }

  await page.goto(base + "/demo");
  const play = page.getByRole("button", { name: "Részlet lejátszása" });
  await play.waitFor();
  assert.equal(await page.evaluate(() => innerWidth), 390);
  await noOverflow();
  await frame("warmup-01");
  await play.tap();
  await page.waitForFunction(() => document.querySelector("audio").currentTime > 0);
  await frame("warmup-02");
  await page.getByRole("button", { name: "1800 és 1900 között" }).tap();
  await page.getByRole("heading", { name: "Eltaláltad!" }).waitFor();
  await page.getByText("1810 · Ludwig van Beethoven – Für Elise", { exact: true }).waitFor();
  await page.waitForFunction(() => document.activeElement.textContent === "Eltaláltad!");
  await noOverflow();
  await frame("warmup-03");
  await page.getByRole("button", { name: "Következő dal" }).tap();
  await page.getByRole("button", { name: "Dal kihagyása" }).tap();
  await page.getByRole("button", { name: "Dal kihagyása" }).tap();
  await page.getByText("1 találat / 1 kör", { exact: true }).waitFor();
  await page.evaluate(() => {
    navigator.canShare = () => false;
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    window.resultImageText = [];
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      window.resultImageText.push(text);
      return fillText.call(this, text, ...args);
    };
  });
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Eredménykártya megosztása" }).tap();
  assert.equal((await downloadPromise).suggestedFilename(), "music-game-eredmeny.png");
  assert.deepEqual(await page.evaluate(() => window.resultImageText),
    ["Music Game by Nelli", "Eredmény", "Bemelegítés", "1 találat / 1 kör"]);
  await frame("warmup-04");
  await page.getByRole("button", { name: "Visszavágó ugyanazzal a listával" }).tap();
  await page.getByRole("button", { name: "1800 és 1900 között" }).waitFor();
  console.log("PASS 390 × 844 touch warm-up, audio start, first reveal, focus, counts, download without answers and three-song rematch");

  await page.goto(base + "/demo/backstage");
  await page.getByText("Neon Kvartett – Éjszakai villamos", { exact: true }).waitFor();
  await noOverflow();
  await frame("backstage-01");
  await page.getByLabel("Helyes évszám").fill("2004");
  await frame("backstage-02");
  await page.getByRole("button", { name: "Javítás jóváhagyása" }).tap();
  await page.getByText("A mintajavítás mentve. Új évszám · 2004").waitFor();
  await frame("backstage-03");
  const small = await browser.newContext({
    viewport: { width: 320, height: 760 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const retry = await small.newPage();
  await retry.route("**/warmup/*.wav", route => route.abort());
  await retry.goto(base + "/demo");
  const button = retry.getByRole("button", { name: "Részlet lejátszása" });
  await button.tap();
  await retry.getByRole("alert").getByText(/hang lejátszása megszakadt/).waitFor();
  await retry.unroute("**/warmup/*.wav");
  await retry.getByRole("button", { name: "Lejátszás újrapróbálása" }).tap();
  await retry.waitForFunction(() => document.querySelector("audio").currentTime > 0);
  await retry.getByText("Hogyan működik? Szöveges példa").tap();
  await retry.getByText(/Ha a két ismert év/).waitFor();
  assert(await retry.evaluate(() => innerWidth === 320 && document.documentElement.scrollWidth <= innerWidth));
  await retry.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert(await retry.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const position = retry.getByRole("button", { name: "1800 és 1900 között" });
  await position.focus();
  await retry.keyboard.press("Tab");
  await retry.keyboard.press("Shift+Tab");
  assert(await position.evaluate(element => element === document.activeElement && element.matches(":focus-visible")
    && getComputedStyle(element).boxShadow !== "none"));
  await position.press("Enter");
  await retry.getByRole("heading", { name: "Eltaláltad!" }).waitFor();
  assert(await retry.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  console.log("PASS 320px warm-up, 200% text, keyboard reveal, failed playback retry and text rules");
  await small.close();
  assert.deepEqual(pageErrors, []);
  console.log("PASS isolated Backstage sample review");
} finally {
  await browser.close();
}
