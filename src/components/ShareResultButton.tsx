"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/client";

export default function ShareResultButton({ scores }: { scores: { name: string; score: string }[] }) {
  const tx = useT();
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function share() {
    setBusy(true);
    setNotice("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 820;
      canvas.height = 216 + scores.length * 58;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error();
      const tokens = getComputedStyle(document.documentElement);
      const color = (name: string) => tokens.getPropertyValue("--" + name).trim();
      ctx.fillStyle = color("background");
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const stripe = ctx.createLinearGradient(0, 0, canvas.width, 0);
      ["primary", "secondary", "accent"].forEach((token, index) => stripe.addColorStop(index / 2, color(token)));
      ctx.fillStyle = stripe;
      ctx.fillRect(0, 0, canvas.width, 14);
      ctx.fillStyle = color("foreground");
      ctx.font = "900 44px 'Sora Variable', sans-serif";
      ctx.fillText("Music Game by Nelli", 42, 82);
      ctx.font = "800 25px 'Sora Variable', sans-serif";
      ctx.fillText(tx("Eredmény"), 42, 130);
      ctx.font = "700 24px 'Sora Variable', sans-serif";
      for (const [index, { name, score }] of scores.entries()) {
        const y = 191 + index * 58;
        ctx.textAlign = "left";
        ctx.fillText(name, 42, y, 260);
        ctx.textAlign = "right";
        ctx.fillText(score, canvas.width - 42, y, 430);
      }
      const blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(value => value ? resolve(value) : reject(new Error()), "image/png"));
      const file = new File([blob], "music-game-eredmeny.png", { type: blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: tx("Music Game · Eredmény") });
      } else {
        const url = URL.createObjectURL(file);
        const download = document.createElement("a");
        download.href = url;
        download.download = file.name;
        download.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice(tx("Az eredménykártya letöltve."));
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setNotice(tx("Nem sikerült megosztani az eredménykártyát."));
    } finally { setBusy(false); }
  }

  return (
    <div className="grid gap-1">
      <Button variant="outline" type="button" onClick={share} disabled={busy}>{tx("Eredménykártya megosztása")}</Button>
      {notice && <p role="status" className="text-sm">{notice}</p>}
    </div>
  );
}
