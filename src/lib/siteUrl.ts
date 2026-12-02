const LOCAL_URL = "http://127.0.0.1:3000";

/** Public origin for absolute metadata URLs. Statically rendered pages read it at build time. */
export function siteUrl(): URL {
  const configured = process.env.PLAYER_APP_URL;
  if (configured && URL.canParse(configured)) {
    const url = new URL(configured);
    if (url.protocol === "https:" || url.protocol === "http:") return new URL(url.origin);
  }
  return new URL(LOCAL_URL);
}
