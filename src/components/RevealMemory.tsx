"use client";
import { useEffect, useState } from "react";
import { playerApi, messageOf, pendingProgress } from "@/lib/playerClient";

export default function RevealMemory({ id, song, party = false }: { id: string; song: string; party?: boolean }) {
  const [text, setText] = useState("");
  useEffect(() => {
    let active = true;
    async function read() {
      if (party) await (await import("@/lib/store")).persistor.flush();
      await pendingProgress();
      return playerApi<{ memory: string }>("decks", { action: "reveal", id, song });
    }
    read()
      .then(r => { if (active) setText(r.memory); }).catch(e => { if (active) setText(messageOf(e)); });
    return () => { active = false; };
  }, [id, song, party]);
  return text && <p className="text-sm font-semibold" aria-live="polite">{text}</p>;
}
