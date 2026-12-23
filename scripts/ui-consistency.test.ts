// Keeps the interface on the rules of DESIGN_SYSTEM.md. A line that breaks one on purpose goes on
// the rule's `allow` list, with the reason.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const files = readdirSync("src", { recursive: true, encoding: "utf8" })
  .map(file => join("src", file).replaceAll("\\", "/"))
  .filter(file => file.endsWith(".tsx"));

interface Rule {
  name: string;
  pattern: RegExp;
  /** Files (or folders) where the rule does not apply. */
  allow?: string[];
}

const rules: Rule[] = [
  { name: "native controls: use components/ui", pattern: /<(select|details|summary)\b|type=["'](checkbox|radio|range|color)["']/,
    allow: ["src/components/ui/"] },
  { name: "text fields: use Input or Textarea", pattern: /<(input|textarea)\b/, allow: ["src/components/ui/"] },
  { name: "radius: only sm, md, lg, xl and full", pattern: /\brounded(-[trblse]{1,2})?-(\[(?!inherit\])|2xl|3xl|4xl)/ },
  { name: "press shadows: use shadow-press-* tokens", pattern: /(?<!drop-)shadow-\[(?=-?\d)(?!0_0_0_)/ },
  { name: "no blurred shadows", pattern: /(?<![-\w])shadow-(2xs|xs|sm|md|lg|xl|2xl)(?![-\w])|drop-shadow-(md|lg|xl|2xl)\b|["' ]shadow["']|rounded-full [^"']*(?<![-\w:[,])shadow(?= )/ },
  { name: "weights: semibold and heavier", pattern: /(?<!placeholder:)\bfont-(thin|extralight|light|normal|medium)\b/,
    // The social preview image is drawn outside the page and has its own styles.
    allow: ["src/lib/og/"] },
  { name: "motion: use the animation classes", pattern: /animate-\[|\[animation:/ },
  { name: "motion: name the properties that transition", pattern: /\btransition-all\b/ },
  { name: "text no smaller than 0.65rem", pattern: /text-\[(0?\.[0-5]\d*rem|0\.6(?!5)\d*rem|\d(\.\d+)?px|10(\.\d+)?px)\]/ },
];

for (const rule of rules) {
  test(rule.name, () => {
    const found = files
      .filter(file => !rule.allow?.some(prefix => file.startsWith(prefix)))
      .flatMap(file => readFileSync(file, "utf8").split("\n").flatMap((line, index) =>
        // Comments may name what they replace.
        !/^\s*(\/\/|\/?\*|\{\/\*)/.test(line) && rule.pattern.test(line) ? [file + ":" + (index + 1) + "  " + line.trim().slice(0, 120)] : []));
    assert.deepEqual(found, []);
  });
}
