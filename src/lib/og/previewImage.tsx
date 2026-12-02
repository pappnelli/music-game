import { ImageResponse } from "next/og";
import sora from "./soraGlyphs.json";

export const previewSize = { width: 1200, height: 630 };
export const previewContentType = "image/png";

// Light Candy Neon tokens from globals.css; the image renderer cannot read CSS variables.
const color = {
  background: "#fdf0fb",
  card: "#fff8fd",
  foreground: "#2a1240",
  primary: "#ff2ec4",
  primaryShadow: "#b32089",
  secondary: "#9b30ff",
  accent: "#00d9f2",
  accentShadow: "#00879a",
  accentForeground: "#00272e",
  muted: "#8a5f8f",
  cream: "#fdf6ff",
};

const glyphs: Record<string, { w: number; d: string }> = sora.glyphs;

/**
 * One line of heavy Sora. Only the regular outlines are available (see generate-og-glyphs.mjs),
 * so `weight` thickens them with a same-coloured stroke, in font units.
 */
function Line({ text, size, fill, weight = 55 }: { text: string; size: number; fill: string; weight?: number }) {
  const gap = weight * 0.8;
  let x = weight;
  const paths = [...text].map((character, index) => {
    const glyph = glyphs[character] ?? glyphs["?"];
    const offset = x;
    x += glyph.w + gap;
    return glyph.d ? <path key={index} d={glyph.d} transform={`translate(${offset} 0)`} /> : null;
  });
  const height = sora.ascent - sora.descent;
  const width = x - gap + weight;
  return (
    <svg
      width={(width * size) / sora.unitsPerEm}
      height={(height * size) / sora.unitsPerEm}
      viewBox={`0 0 ${width} ${height}`}
    >
      <g
        transform={`translate(0 ${sora.ascent}) scale(1 -1)`}
        fill={fill}
        stroke={fill}
        strokeWidth={weight}
        strokeLinejoin="round"
      >
        {paths}
      </g>
    </svg>
  );
}

function Disc({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      <circle cx="32" cy="34" r="29" fill={color.primaryShadow} />
      <circle cx="32" cy="30" r="29" fill={color.secondary} />
      <path d="M11.5 50.5 A29 29 0 0 1 52.5 9.5 Z" fill={color.primary} />
      <circle cx="32" cy="30" r="29" fill="none" stroke={color.cream} strokeWidth="2" />
      <circle cx="32" cy="30" r="22" fill="none" stroke="#ffffff" strokeOpacity="0.3" />
      <circle cx="32" cy="30" r="15" fill="none" stroke="#ffffff" strokeOpacity="0.3" />
      <circle cx="32" cy="30" r="10.5" fill={color.cream} />
      <circle cx="32" cy="30" r="2.7" fill={color.foreground} />
    </svg>
  );
}

/**
 * Social preview card. Every text is fixed copy: invite tokens live in the URL fragment, and no
 * deck, player or result data may appear here.
 */
export function previewImage({ title, lines, badge }: { title: string; lines: string[]; badge: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: "48px 48px 62px", background: color.background }}>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 56px",
            background: color.card,
            border: `4px solid ${color.primary}`,
            borderRadius: 40,
            boxShadow: `0 14px 0 0 ${color.primaryShadow}`,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <Line text="MUSIC GAME" size={34} fill={color.secondary} />
            <div style={{ display: "flex", marginTop: 20 }}>
              <Line text={title} size={76} fill={color.foreground} weight={70} />
            </div>
            <div style={{ display: "flex", flexDirection: "column", marginTop: 20 }}>
              {lines.map((line) => (
                <Line key={line} text={line} size={34} fill={color.muted} weight={30} />
              ))}
            </div>
            <div
              style={{
                display: "flex",
                alignSelf: "flex-start",
                marginTop: 36,
                padding: "10px 32px",
                background: color.accent,
                borderRadius: 999,
                boxShadow: `0 8px 0 0 ${color.accentShadow}`,
              }}
            >
              <Line text={badge} size={30} fill={color.accentForeground} />
            </div>
          </div>
          <Disc size={260} />
        </div>
      </div>
    ),
    previewSize,
  );
}
