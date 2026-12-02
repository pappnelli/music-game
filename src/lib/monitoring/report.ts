import { safePath, scrubText } from "./scrub";

/**
 * A minimal Sentry client: it sends only what is listed here (error type, scrubbed message, code
 * locations, masked path), with no cookies, headers, user, breadcrumbs or request bodies. It does
 * nothing unless NEXT_PUBLIC_SENTRY_DSN is set.
 */
export function parseDsn(dsn: string | undefined): { url: string; dsn: string } | null {
  if (!dsn || !URL.canParse(dsn)) return null;
  const { protocol, username, host, pathname } = new URL(dsn);
  const parts = pathname.split("/").filter(Boolean);
  const project = parts.pop();
  if (!username || !project || !/^https?:$/.test(protocol)) return null;
  const prefix = parts.length ? "/" + parts.join("/") : "";
  return { dsn, url: `${protocol}//${host}${prefix}/api/${project}/envelope/?sentry_key=${username}&sentry_version=7` };
}

/** Stack lines reduced to function, file name and position; query strings and hosts are dropped. */
export function frames(stack: string | undefined) {
  return (stack ?? "").split("\n").flatMap(line => {
    const match = /^\s*(?:at\s+)?(?:(.*?)(?:\s+\(|@))?\(?([^()@\s]+?):(\d+):(\d+)\)?\s*$/.exec(line);
    if (!match) return [];
    const [, fn, file, lineno, colno] = match;
    const filename = file.replace(/[?#].*$/, "").replace(/\\/g, "/").replace(/^.*?(\/_next\/|\/\.next\/|\/src\/|\/node_modules\/)/, "$1")
      .replace(/^[a-z]+:\/\/[^/]+/i, "");
    return [{ function: fn ? scrubText(fn, 80) : "?", filename: filename.slice(-160), lineno: Number(lineno), colno: Number(colno) }];
  }).slice(0, 30).reverse();
}

export function buildEvent(error: unknown, context: { runtime: "browser" | "server"; path?: string; release?: string }) {
  const value = error instanceof Error ? error : new Error(typeof error === "string" ? error : "Non-error thrown");
  return {
    event_id: crypto.randomUUID().replace(/-/g, ""),
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: "error",
    environment: process.env.NODE_ENV,
    release: context.release,
    tags: { runtime: context.runtime, path: context.path ? safePath(context.path) : undefined },
    exception: { values: [{ type: scrubText(value.name || "Error", 60), value: scrubText(value.message),
      stacktrace: { frames: frames(value.stack) } }] },
  };
}

const sent = new Set<string>();

export async function reportError(error: unknown, context: { runtime: "browser" | "server"; path?: string }) {
  const target = parseDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);
  if (!target) return;
  try {
    const event = buildEvent(error, context);
    const [first] = event.exception.values;
    const key = first.type + first.value + JSON.stringify(first.stacktrace.frames.at(-1));
    if (sent.has(key) || sent.size >= 50) return;
    sent.add(key);
    // The server forgets after a minute; a browser tab reports each distinct error once.
    if (context.runtime === "server") setTimeout(() => sent.delete(key), 60_000).unref?.();
    const body = [{ event_id: event.event_id, dsn: target.dsn }, { type: "event" }, event].map(item => JSON.stringify(item)).join("\n");
    await fetch(target.url, { method: "POST", body, headers: { "Content-Type": "text/plain;charset=UTF-8" },
      ...(context.runtime === "browser" ? { keepalive: true, credentials: "omit" as const, referrerPolicy: "no-referrer" as const } : {}),
      signal: AbortSignal.timeout(5000) });
  } catch {
    // Reporting must never break the app.
  }
}
