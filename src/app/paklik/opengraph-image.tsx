import { previewContentType, previewImage, previewSize } from "@/lib/og/previewImage";
import { msg } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";

export const alt = "Music Game – zenei paklik";
export const size = previewSize;
export const contentType = previewContentType;

export default async function Image() {
  const tx = await getT();
  return previewImage({
    title: tx(msg("Zenei lista")),
    lines: [tx(msg("Nyisd meg a hivatkozást,")), tx(msg("és játssz a dalokkal."))],
    badge: tx(msg("Lista megnyitása")),
  });
}
