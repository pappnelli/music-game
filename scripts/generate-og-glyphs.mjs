// Extracts Sora outlines for the social preview images (`src/lib/og`). Satori cannot read the
// app's woff2 font, so the images draw these paths instead. Re-run after changing the font:
//   node scripts/generate-og-glyphs.mjs
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// Next ships fontkit for next/font; using it here avoids an extra dependency.
const fontkitModule = require("next/dist/compiled/@next/font/dist/fontkit");
const fontkit = fontkitModule.default ?? fontkitModule;
const load = (subset) =>
  fontkit(readFileSync(require.resolve(`@fontsource-variable/sora/files/sora-${subset}-wght-normal.woff2`)));

const fonts = [load("latin"), load("latin-ext")];
const characters =
  " !\"#%&'()+,-./0123456789:;?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz" +
  "ÁÉÍÓÖŐÚÜŰáéíóöőúüű–—·…„”’";

const glyphs = {};
for (const character of characters) {
  const code = character.codePointAt(0);
  const font = fonts.find((candidate) => candidate.hasGlyphForCodePoint(code));
  if (!font) throw new Error(`No Sora glyph for "${character}"`);
  const glyph = font.glyphForCodePoint(code);
  glyphs[character] = { w: glyph.advanceWidth, d: glyph.path.toSVG() };
}

const { unitsPerEm, ascent, descent } = fonts[0];
const target = new URL("../src/lib/og/", import.meta.url);
mkdirSync(target, { recursive: true });
writeFileSync(new URL("soraGlyphs.json", target), JSON.stringify({ unitsPerEm, ascent, descent, glyphs }) + "\n");
console.log(`Wrote ${Object.keys(glyphs).length} glyphs`);
