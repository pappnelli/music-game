"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { CheckCircle2, Music } from "lucide-react";
import { Providers } from "@/components/Providers";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useT } from "@/lib/i18n/client";
import { messageOf } from "@/lib/playerClient";
import { unlinkSpotify, useSpotifyConnection } from "@/lib/spotifyConnection";

function SpotifyLinkCard() {
  const tx = useT();
  const { linked, connected, loading, signedIn, spotifyUser } = useSpotifyConnection();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function disconnect() {
    setBusy(true);
    setNotice("");
    try {
      await unlinkSpotify();
      setNotice(tx("A Spotify-fiókot leválasztottuk a profilodról."));
    } catch (e) { setNotice(messageOf(e)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="gap-4 p-5">
      <h2 className="text-xl font-black">{tx("Spotify-fiók")}</h2>
      {loading ? <Skeleton className="h-11" /> : linked ? <>
        <p className="flex w-fit items-center gap-1.5 rounded-full border-2 border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-bold text-accent">
          <CheckCircle2 className="size-4" aria-hidden />{tx("Összekapcsolva")}{spotifyUser ? ` · ${spotifyUser}` : ""}
        </p>
        <p className="text-sm font-semibold text-muted-foreground">
          {tx("A Spotify a profilodhoz kötve marad: új böngészőben vagy eszközön sem kell újra csatlakoztatnod, és a lejátszólisták importálása is működik.")}
        </p>
        <Button variant="outline" disabled={busy} onClick={() => void disconnect()}>{tx("Leválasztás")}</Button>
      </> : connected ? <p role="status" className="text-sm font-semibold">{tx("A Spotify-fiók hozzákötése a profilodhoz…")}</p> : <>
        <p className="text-sm font-semibold text-muted-foreground">
          {signedIn ? tx("Egyszer kapcsold össze a Spotify-fiókodat: ezután minden eszközödön megjegyzi a profilod, és nem kell újra bejelentkezned.")
            : tx("Jelentkezz be a játékprofilodba, hogy a Spotify-fiókod hozzá tudjon kötődni.")}
        </p>
        <Button variant="secondary" disabled={!signedIn} onClick={() => void signIn("spotify", { callbackUrl: "/beallitasok?lap=spotify" })}>
          <Music className="size-4" aria-hidden />{tx("Spotify összekapcsolása")}
        </Button>
      </>}
      <p role="status" className="text-sm font-semibold">{notice}</p>
    </Card>
  );
}

/** Links a Spotify account to the profile for good (the sign-in is stored on the server, encrypted). */
export default function SpotifyCard() {
  return <Providers><SpotifyLinkCard /></Providers>;
}
