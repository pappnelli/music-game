// Renders the PWA / home-screen icons from the light-theme disc in `src/app/icon.svg`.
// Run once after changing the logo: `node scripts/generate-app-icons.mjs`
// Uses the installed Chrome (or TEST_CHROMIUM_PATH), like the acceptance suites.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright-core";

const root = process.cwd();

// The disc from icon.svg (light theme), drawn in a 64x64 box.
const disc = `
  <defs>
    <linearGradient id="face" gradientUnits="userSpaceOnUse" x1="3" y1="1" x2="61" y2="59">
      <stop offset="0%" stop-color="#ff2ec4"/><stop offset="49%" stop-color="#ff2ec4"/>
      <stop offset="51%" stop-color="#9b30ff"/><stop offset="100%" stop-color="#9b30ff"/>
    </linearGradient>
  </defs>
  <circle cx="32" cy="34" r="29" fill="#b32089"/>
  <circle cx="32" cy="30" r="29" fill="url(#face)" stroke="#fdf6ff" stroke-width="2"/>
  <circle cx="32" cy="30" r="22" fill="none" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1"/>
  <circle cx="32" cy="30" r="15" fill="none" stroke="#ffffff" stroke-opacity="0.3" stroke-width="1"/>
  <circle cx="32" cy="30" r="10.5" fill="#fdf6ff"/>
  <circle cx="32" cy="30" r="2.7" fill="#2a1240"/>`;

// Candy Neon screen background: violet -> cyan -> pink washed into the light base (#fdf0fb).
const background = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ebd3fd"/>
      <stop offset="45%" stop-color="#d4f1f7"/>
      <stop offset="100%" stop-color="#fdc8ef"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" fill="url(#bg)"/>`;

/** `discScale`: share of the canvas the 64px disc box takes. */
function svg({ size, withBackground, discScale }) {
  const box = 64 * discScale;
  const offset = (64 - box) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
    ${withBackground ? background : ""}
    <g transform="translate(${offset} ${offset}) scale(${discScale})">${disc}</g>
  </svg>`;
}

const targets = [
  // "any" purpose: transparent, the disc nearly fills the canvas.
  { file: "public/icons/icon-192.png", size: 192, withBackground: false, discScale: 0.94 },
  { file: "public/icons/icon-512.png", size: 512, withBackground: false, discScale: 0.94 },
  // "maskable": full-bleed background, disc inside the 80% safe zone.
  { file: "public/icons/icon-maskable-512.png", size: 512, withBackground: true, discScale: 0.62 },
  // iOS ignores transparency (it fills black), so the apple icon is opaque too.
  { file: "src/app/apple-icon.png", size: 180, withBackground: true, discScale: 0.72 },
];

const browser = await chromium.launch({
  executablePath: process.env.TEST_CHROMIUM_PATH,
  channel: process.env.TEST_CHROMIUM_PATH ? undefined : "chrome",
  headless: true,
});
try {
  const page = await browser.newPage();
  for (const target of targets) {
    await page.setViewportSize({ width: target.size, height: target.size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${svg(target)}</body></html>`);
    const png = await page.locator("svg").screenshot({ omitBackground: true });
    await mkdir(join(root, target.file, ".."), { recursive: true });
    await writeFile(join(root, target.file), png);
    console.log(`wrote ${target.file} (${target.size}x${target.size})`);
  }
} finally {
  await browser.close();
}
