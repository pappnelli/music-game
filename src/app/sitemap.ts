import type { MetadataRoute } from "next";
import { legalLinks, legalStatus } from "@/lib/legalConfig";
import { navFlags } from "@/lib/server/navFlags";
import { siteUrl } from "@/lib/siteUrl";

/** Public entry pages only; invitation, personal and editor URLs stay out. */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["/", "/setup", "/solo", "/demo", "/demo/pakli", "/sugo", ...(navFlags().rooms ? ["/buliszoba"] : []),
    ...(legalStatus.approved ? legalLinks.map((link) => link.href) : [])];
  return paths.map((path) => ({ url: new URL(path, siteUrl()).href }));
}
