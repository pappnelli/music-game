import { createPrivateKey, sign } from "node:crypto";

/**
 * Web Push without a payload: the push service only learns that "something happened"; the service
 * worker then asks this app for the text. That needs just a VAPID signature (RFC 8292), no
 * encryption library, and no player data ever passes through Google, Apple or Mozilla.
 */
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

export function vapidKeys(): VapidKeys | null {
  const { VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey, VAPID_SUBJECT: subject } = process.env;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

export function vapidHeader(endpoint: string, keys: VapidKeys, now = Date.now()) {
  const point = Buffer.from(keys.publicKey, "base64url");
  if (point.length !== 65 || point[0] !== 4) throw new Error("Invalid VAPID public key.");
  const key = createPrivateKey({ format: "jwk", key: { kty: "EC", crv: "P-256", d: keys.privateKey,
    x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") } });
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = encode({ typ: "JWT", alg: "ES256" }) + "."
    + encode({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: keys.subject });
  const signature = sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return `vapid t=${unsigned}.${signature}, k=${keys.publicKey}`;
}

const pushHosts = [/^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^web\.push\.apple\.com$/,
  /\.push\.apple\.com$/, /\.notify\.windows\.com$/];

/**
 * The server calls whatever address a browser registers, so only the known push services are
 * accepted. PUSH_TEST_ORIGIN adds one local capture server for the acceptance tests.
 */
export function allowedEndpoint(endpoint: string): boolean {
  if (endpoint.length > 1000 || !URL.canParse(endpoint)) return false;
  const url = new URL(endpoint);
  if (url.username || url.password) return false;
  const test = process.env.PUSH_TEST_ORIGIN;
  if (test && url.origin === test && url.hostname === "127.0.0.1") return true;
  return url.protocol === "https:" && !url.port && pushHosts.some(host => host.test(url.hostname));
}

/** "gone" means the subscription no longer exists and should be deleted. */
export async function sendPush(endpoint: string, keys: VapidKeys): Promise<"sent" | "gone" | "failed"> {
  if (!allowedEndpoint(endpoint)) return "gone";
  try {
    const response = await fetch(endpoint, { method: "POST", redirect: "error", signal: AbortSignal.timeout(5000),
      headers: { Authorization: vapidHeader(endpoint, keys), TTL: "86400", Urgency: "normal", "Content-Length": "0" } });
    return response.ok ? "sent" : response.status === 404 || response.status === 410 ? "gone" : "failed";
  } catch { return "failed"; }
}
