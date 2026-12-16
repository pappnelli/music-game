"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, Copy, Share2, UserPlus } from "lucide-react";
import PlayerAvatar from "@/components/PlayerAvatar";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useT } from "@/lib/i18n/client";
import type { Friend, FriendsView } from "@/lib/friendTypes";
import { messageOf, playerApi, RequestError } from "@/lib/playerClient";
import { roomApi } from "@/lib/roomClient";
import { JoinCode } from "./RoomLobby";

/** Everything that brings somebody into the room: the code, the link, the system share sheet and the friends list. */
export default function RoomInvite({ id, url, size }: { id: string; url: string; size?: "xl" }) {
  const tx = useT();
  const [copied, setCopied] = useState(false);
  const [friends, setFriends] = useState<Friend[] | "loading" | "signed-out">("loading");
  const [sent, setSent] = useState<string[]>([]);
  const [error, setError] = useState("");
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  function open(next: boolean) {
    if (!next) return;
    setError("");
    setCopied(false);
    playerApi<FriendsView>("friends").then(view => setFriends(view.friends), () => setFriends("signed-out"));
  }

  async function copy() {
    setError("");
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch { setError(tx("A link másolása nem sikerült. Jelöld ki, és másold kézzel.")); }
  }

  async function share() {
    // Closing the share sheet rejects too, and that is not an error.
    await navigator.share({ url, title: tx("Buliszoba"), text: tx("Gyere játszani velem a Music Game-ben!") }).catch(() => {});
  }

  async function invite(friend: string) {
    setError("");
    try {
      await roomApi(id, { action: "invite", friend });
      setSent(list => [...list, friend]);
    } catch (e) {
      setError(e instanceof RequestError ? messageOf(e) : tx("A meghívó nem ment el. Próbáld újra."));
    }
  }

  return <Dialog onOpenChange={open}>
    <DialogTrigger asChild><Button size={size} className={size ? "w-full max-w-md" : undefined}><UserPlus aria-hidden />{tx("Játékosok meghívása")}</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] max-w-sm grid-cols-[minmax(0,1fr)] justify-items-center overflow-y-auto text-center">
      <DialogTitle>{tx("Olvasd be a csatlakozáshoz")}</DialogTitle>
      <JoinCode url={url} className="max-w-52" />
      <DialogDescription>{tx("Olvasd be a kódot a csapat telefonjával, vagy küldd el a linket.")}</DialogDescription>
      <a href={url} className="w-full min-w-0 text-sm break-all underline">{url}</a>
      <div className="flex w-full flex-wrap justify-center gap-2">
        <Button variant="outline" onClick={() => void copy()}>{copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? tx("Link kimásolva") : tx("Link másolása")}</Button>
        {canShare && <Button variant="outline" onClick={() => void share()}><Share2 aria-hidden />{tx("Megosztás")}</Button>}
      </div>
      <div className="flex w-full min-w-0 flex-col gap-2">
        <h3 className="t-section">{tx("Hívd a barátaidat")}</h3>
        {friends === "loading" ? <p role="status" className="text-sm font-semibold text-muted-foreground">{tx("Betöltés…")}</p>
          : friends === "signed-out" ? <p className="text-sm font-semibold text-muted-foreground"><Link href="/profil" className="underline">{tx("Jelentkezz be")}</Link>{" "}{tx("a profilodba, és innen is hívhatod a barátaidat.")}</p>
          : !friends.length ? <p className="text-sm font-semibold text-muted-foreground">{tx("Még nincs barátod az appban.")}{" "}<Link href="/baratok" className="underline">{tx("Barátok keresése")}</Link></p>
          : <ul className="grid gap-2">
            {friends.map(friend => <li key={friend.id} className="flex min-w-0 items-center gap-2 rounded-md border-2 border-border bg-muted/40 px-2 py-1.5 text-left">
              <PlayerAvatar size={28} color={friend.avatar} icons={friend.icons} />
              <span className="min-w-0 flex-1 truncate text-sm font-black">{friend.name}</span>
              <Button size="sm" variant={sent.includes(friend.id) ? "outline" : "default"} disabled={sent.includes(friend.id)} onClick={() => void invite(friend.id)}>
                {sent.includes(friend.id) ? tx("Meghívva") : tx("Meghívás")}
              </Button>
            </li>)}
          </ul>}
      </div>
      {error && <p role="alert" className="text-sm font-bold">{error}</p>}
    </DialogContent>
  </Dialog>;
}
