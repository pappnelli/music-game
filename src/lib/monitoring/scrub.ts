/** Everything that leaves the app for analytics or error reporting goes through these filters. */

const knownRoutes = new Set(["", "adatvedelem", "backstage", "baratok", "beallitasok", "buliszoba", "demo", "end",
  "error", "feltetelek", "game", "kapcsolat", "paklik", "profil", "setup", "solo", "sugo", "zeneparbaj"]);
const knownChildren = new Set(["backstage", "login", "pakli", "reports"]);

/** A page path without query or fragment (that is where invite and sign-in codes live), with IDs masked. */
export function safePath(input: string): string {
  let path: string;
  try { path = new URL(input, "http://local.invalid").pathname; } catch { return "/"; }
  const parts = path.split("/").filter(Boolean);
  if (!parts.length) return "/";
  if (!knownRoutes.has(parts[0])) return "/:other";
  return "/" + parts.map((part, index) => index === 0 || knownChildren.has(part) ? part : ":id").join("/");
}

/** Removes addresses, links, codes and quoted values from free text such as an error message. */
export function scrubText(input: unknown, limit = 300): string {
  return String(input ?? "")
    .replace(/[a-z][a-z0-9+.-]*:\/\/[^\s"'<>)]+/gi, "[url]")
    .replace(/[^\s"'<>()]+(@|%40)[^\s"'<>()]+\.[a-z]{2,}/gi, "[email]")
    .replace(/[#?&][\w-]+=[^\s&"']+/g, "[query]")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "[id]")
    .replace(/\b(?=[\w-]*\d)[\w-]{16,}\b/g, "[code]")
    .replace(/(["'`„])(?:(?!["'`”]).){1,200}(["'`”])/g, "$1[value]$2")
    .replace(/\b(\d{1,3}\.){3}\d{1,3}\b/g, "[ip]")
    .slice(0, limit);
}
