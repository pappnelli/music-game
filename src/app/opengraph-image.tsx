import { previewContentType, previewImage, previewSize } from "@/lib/og/previewImage";
import { msg } from "@/lib/i18n/core";
import { getT } from "@/lib/i18n/server";

export const alt = "Music Game – zenei idővonaljáték";
export const size = previewSize;
export const contentType = previewContentType;

export default async function Image() {
  const tx = await getT();
  return previewImage({
    title: tx(msg("Hová illik a dal?")),
    lines: [tx(msg("Hallgasd meg, és tedd a helyére")), tx(msg("az idővonalon."))],
    badge: tx(msg("Szólóban és csapatokkal")),
  });
}
