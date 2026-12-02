import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { localeCookie, pickLocale, translate, type Locale, type Translate } from "./core";

export async function getLocale(): Promise<Locale> {
  return pickLocale((await cookies()).get(localeCookie)?.value, (await headers()).get("accept-language"));
}

export async function getT(): Promise<Translate> {
  const locale = await getLocale();
  return (key, params) => translate(locale, key, params);
}

/** Translates the `title` and `description` of a page, keeping everything else. */
export async function localizedMetadata(base: Metadata & { title?: string; description?: string }): Promise<Metadata> {
  const tx = await getT();
  return {
    ...base,
    ...(base.title ? { title: tx(base.title) } : {}),
    ...(base.description ? { description: tx(base.description) } : {}),
  };
}

export function requestT(request: Parameters<typeof requestLocale>[0]): Translate {
  const locale = requestLocale(request);
  return (key, params) => translate(locale, key, params);
}

export function requestLocale(request: { headers: Headers }): Locale {
  const cookie = request.headers.get("cookie")?.split(";").map(part => part.trim().split("="))
    .find(([name]) => name === localeCookie)?.[1];
  return pickLocale(cookie, request.headers.get("accept-language"));
}
