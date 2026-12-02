import { previewContentType, previewImage, previewSize } from "@/lib/og/previewImage";
import { msg } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";

export const alt = "Music Game – Zenepárbaj";
export const size = previewSize;
export const contentType = previewContentType;

export default async function Image() {
  const tx = await getT();
  return previewImage({
    title: tx(msg("Zenepárbaj")),
    lines: [tx(msg("Ugyanazok a dalok, két játékos.")), tx(msg("Ki rakja jobban sorrendbe?"))],
    badge: tx(msg("Fogadd el a kihívást")),
  });
}
