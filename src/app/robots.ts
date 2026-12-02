import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/siteUrl";

// No crawler has business here: the API and the editor.
const closed = ["/api/", "/backstage", "/demo/backstage"];
// Personal, invitation and in-progress pages. They also send `noindex`.
const personal = ["/baratok", "/paklik", "/profil", "/zeneparbaj", "/buliszoba/", "/game", "/end", "/error", "/beallitasok"];
const previewImages = ["/paklik", "/baratok", "/zeneparbaj", "/end"].map((path) => `${path}/opengraph-image`);
// Link preview fetchers must reach the invitation pages to read their (generic) preview tags.
const previewBots = ["facebookexternalhit", "Facebot", "WhatsApp", "Twitterbot", "LinkedInBot", "Slackbot", "Discordbot", "TelegramBot"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: ["/", ...previewImages], disallow: [...closed, ...personal] },
      { userAgent: previewBots, allow: "/", disallow: closed },
    ],
    sitemap: new URL("/sitemap.xml", siteUrl()).href,
  };
}
