import { en } from "./en";

/**
 * Hungarian is the base language: the text in the code is the dictionary key, `en.ts` holds the
 * English version. URLs never contain the language, so saved games and invite links keep working.
 */
export const locales = ["hu", "en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "hu";
export const localeCookie = "mg_lang";
export const localeNames: Record<Locale, string> = { hu: "Magyar", en: "English" };
export const intlLocale: Record<Locale, string> = { hu: "hu-HU", en: "en-GB" };

export type Params = Record<string, string | number | null | undefined>;
export type Translate = (key: string, params?: Params) => string;

/** `Szó|context` keeps two meanings of one Hungarian word apart; the suffix is never shown. */
const contextSuffix = /\|[a-z]+$/;

export const isLocale = (value: unknown): value is Locale => locales.includes(value as Locale);

/** Unknown keys (user content, server text added later) come back unchanged. */
export function translate(locale: Locale, key: string, params?: Params): string {
  const text = locale === "en" && Object.hasOwn(en, key) ? en[key] : key.replace(contextSuffix, "");
  if (!params) return text;
  return text.replace(/\{(\d+)\}/g, (match, name: string) => name in params ? String(params[name] ?? "") : match);
}

/**
 * Marks text that is defined outside a component (constants, reducers, server errors). It returns
 * the Hungarian text; whoever displays it passes it through `tx()`.
 */
export function msg(key: string, params?: Params): string {
  return params ? translate(defaultLocale, key, params) : key;
}

/** The language of the open page, for code that runs in the browser outside React. */
export function pageLocale(): Locale {
  const lang = typeof document === "undefined" ? undefined : document.documentElement.lang;
  return isLocale(lang) ? lang : defaultLocale;
}

/** First supported language of an `Accept-Language` header, by quality. */
export function fromAcceptLanguage(header: string | null | undefined): Locale {
  const wanted = (header ?? "").split(",").map((part, order) => {
    const [tag, ...options] = part.trim().split(";");
    const quality = options.map(o => o.trim()).find(o => o.startsWith("q="));
    return { language: tag.toLowerCase().split("-")[0], q: quality ? Number(quality.slice(2)) : 1, order };
  }).filter(item => item.q > 0).sort((a, b) => b.q - a.q || a.order - b.order);
  return wanted.map(item => item.language).find(isLocale) ?? defaultLocale;
}

/** An explicit choice (cookie) always wins over the browser's preference. */
export function pickLocale(cookie: string | null | undefined, acceptLanguage: string | null | undefined): Locale {
  return isLocale(cookie) ? cookie : fromAcceptLanguage(acceptLanguage);
}
