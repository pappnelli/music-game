import { previewContentType, previewImage, previewSize } from "@/lib/og/previewImage";
import { msg } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";

export const alt = "Music Game – eredmény";
export const size = previewSize;
export const contentType = previewContentType;

export default async function Image() {
  const tx = await getT();
  return previewImage({
    title: tx(msg("Eredmény")),
    lines: [tx(msg("Lement a kör! Próbáld ki te is")), tx(msg("a zenei idővonaljátékot."))],
    badge: tx(msg("Új játék indítása")),
  });
}
