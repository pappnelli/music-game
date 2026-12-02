import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import ts from "typescript";
import { fromAcceptLanguage, msg, pickLocale, translate } from "../src/lib/i18n/core";
import { en } from "../src/lib/i18n/en";

/** The Hungarian dictionary is the source code itself: every literal passed to tx() or msg(). */
function sourceKeys() {
  const keys = new Map<string, string>();
  const dynamic: string[] = [];
  const walk = (dir: string): string[] => readdirSync(dir, { withFileTypes: true })
    .flatMap(entry => entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)]);
  for (const file of [...walk("src"), "public/sw.js"].filter(file => /\.tsx?$/.test(file))) {
    const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true,
      file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "msg") {
        const [first] = node.arguments;
        if (first && ts.isStringLiteralLike(first)) keys.set(first.text, file);
        else dynamic.push(file + ": " + node.getText());
      }
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && ["tx", "say"].includes(node.expression.text)) {
        const [first] = node.arguments;
        if (first && ts.isStringLiteralLike(first)) keys.set(first.text, file);
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { keys, dynamic };
}

const placeholders = (text: string) => new Set(text.match(/\{\d+\}/g) ?? []);

test("the Hungarian and English dictionaries have the same keys", () => {
  const { keys, dynamic } = sourceKeys();
  assert.deepEqual(dynamic, [], "msg() needs a literal key");
  assert.deepEqual([...keys].filter(([key]) => !Object.hasOwn(en, key)), [], "missing from en.ts");
  assert.deepEqual(Object.keys(en).filter(key => !keys.has(key)), [], "unused entries in en.ts");
});

test("translations keep the placeholders and are never empty", () => {
  for (const [key, text] of Object.entries(en)) {
    assert.ok(text.trim(), key);
    const source = placeholders(key);
    // English may leave a Hungarian suffix placeholder out, but cannot invent one.
    assert.deepEqual([...placeholders(text)].filter(name => !source.has(name)), [], key);
    if (key !== "{0}-{1} évek") assert.equal(placeholders(text).size, source.size, key);
  }
});

test("language choice and translation", () => {
  assert.equal(fromAcceptLanguage("en-US,en;q=0.9"), "en");
  assert.equal(fromAcceptLanguage("hu-HU,hu;q=0.9,en;q=0.8"), "hu");
  assert.equal(fromAcceptLanguage("de-DE,en;q=0.5,hu;q=0.7"), "hu");
  assert.equal(fromAcceptLanguage("de-DE,fr"), "hu");
  assert.equal(fromAcceptLanguage(null), "hu");
  assert.equal(pickLocale("hu", "en-US"), "hu");
  assert.equal(pickLocale("xx", "en-US"), "en");
  assert.equal(translate("hu", msg("Cím|postal")), "Cím");
  assert.equal(translate("en", msg("Cím|postal")), "Address");
  assert.equal(translate("en", "{0} előtt", { "0": 1990 }), "before 1990");
  // Player content is never mistaken for a key of the dictionary object.
  assert.equal(translate("en", "constructor"), "constructor");
});
