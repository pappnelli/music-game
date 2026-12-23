"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { Camera, CameraOff, Music2, Pause, Play, RefreshCw, ScanLine } from "lucide-react";
import Disc from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import RecordHero from "@/components/RecordHero";
import { Field } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { loadSongs } from "@/lib/songLoader";
import { spotifyDevices, type ConnectDevice, type PlaybackFailure } from "@/lib/spotifyConnect";
import { useSpotifyConnection } from "@/lib/spotifyConnection";
import { spotifyTrackId } from "@/lib/spotifyLinks";
import { useSpotifyPlayback, type PlaybackResult, type PlaybackTarget } from "@/lib/spotifyPlayback";

const failures: Record<PlaybackFailure, string> = {
  login: msg("A Spotify-bejelentkezés lejárt. Csatlakoztasd újra."),
  premium: msg("A lejátszáshoz Spotify Premium előfizetés kell."),
  "no-device": msg("Nem találok ébren lévő Spotifyt. Nyisd meg egyszer a Spotify appot, indíts el benne bármit, gyere vissza ide, és próbáld újra."),
  failed: msg("Nem sikerült elindítani a zenét. Próbáld újra, vagy válassz másik eszközt."),
};

/** Reads a QR code out of the current camera picture; null if there is none. */
async function readQr(video: HTMLVideoElement, canvas: HTMLCanvasElement) {
  if (video.readyState < 2 || !video.videoWidth) return null;
  const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  // Safari has no BarcodeDetector, so the decoder comes along; it is loaded only here.
  const { default: jsQR } = await import("jsqr");
  return jsQR(data, width, height)?.data ?? null;
}

type Status =
  | { kind: "idle" }
  | { kind: "scanning" }
  | { kind: "starting" }
  | { kind: "loaded"; playing: boolean; device?: string }
  | { kind: "error"; message: string; login?: boolean };

export default function ScannerClient() {
  const tx = useT();
  const { connected, loading } = useSpotifyConnection();
  const { play, toggle, unlock } = useSpotifyPlayback();
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [target, setTarget] = useState<PlaybackTarget>("auto");
  const [devices, setDevices] = useState<ConnectDevice[]>([]);
  const [link, setLink] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const known = useRef<Promise<Set<string>> | null>(null);
  const [track, setTrack] = useState<string | null>(null);

  /** The Spotify ids of every song in the database, asked once and again after a failure. */
  const catalog = useCallback(() => {
    known.current ??= loadSongs()
      .then(songs => new Set(songs.flatMap(song => spotifyTrackId(song.spotifyId) ?? [])))
      .catch(error => { known.current = null; throw error; });
    return known.current;
  }, []);

  const refreshDevices = useCallback(async () => {
    const found = await spotifyDevices();
    if (typeof found !== "string") setDevices(found);
  }, []);

  useEffect(() => {
    if (!connected) return;
    catalog().catch(() => {});
    void spotifyDevices().then(found => { if (typeof found !== "string") setDevices(found); });
  }, [connected, catalog]);

  const show = useCallback((result: PlaybackResult) => {
    setStatus(result.ok
      ? { kind: "loaded", playing: result.playing, device: result.device }
      : { kind: "error", message: tx(failures[result.reason]), login: result.reason === "login" });
  }, [tx]);

  const open = useCallback(async (text: string) => {
    const id = spotifyTrackId(text);
    setTrack(null);
    if (!id) return setStatus({ kind: "error", message: tx("Ez a kód nem egy Spotify-dal linkje.") });
    setStatus({ kind: "starting" });
    let ids: Set<string>;
    try { ids = await catalog(); }
    catch { return setStatus({ kind: "error", message: tx("Nem sikerült betölteni a daltárat.") }); }
    if (!ids.has(id)) return setStatus({ kind: "error", message: tx("Ez a dal nincs benne a játék adatbázisában.") });
    setTrack(id);
    show(await play(id, target));
  }, [catalog, play, show, target, tx]);

  const openRef = useRef(open);
  useEffect(() => { openRef.current = open; }, [open]);

  // The camera runs exactly while the status says so; leaving the page or finding a code releases it.
  const scanning = status.kind === "scanning";
  useEffect(() => {
    if (!scanning) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let over = false;
    const canvas = document.createElement("canvas");
    const look = async () => {
      const video = videoRef.current;
      const text = video ? await readQr(video, canvas).catch(() => null) : null;
      if (over) return;
      if (text) {
        navigator.vibrate?.(60);
        void openRef.current(text);
      } else timer = window.setTimeout(look, 200);
    };
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("", "NotSupportedError");
        const granted = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } } });
        if (over) return granted.getTracks().forEach(track => track.stop());
        stream = granted;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        void look();
      } catch (error) {
        if (over) return;
        const name = error instanceof DOMException ? error.name : "";
        setStatus({ kind: "error", message: name === "NotAllowedError"
          ? tx("A kamera használata le van tiltva. Engedélyezd a böngészőben, vagy illeszd be lent a linket.")
          : tx("A kamera itt nem érhető el. Illeszd be lent a dal linkjét.") });
      }
    })();
    return () => {
      over = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach(track => track.stop());
    };
  }, [scanning, tx]);

  if (loading && !connected) return <p role="status">{tx("Betöltés…")}</p>;

  const connect = () => void signIn("spotify", { callbackUrl: "/szkenner" });

  if (!connected) return (
    <Card className="mx-auto w-full max-w-md items-center gap-4 p-5 text-center">
      <RecordHero spin={false} />
      <h2 className="text-xl font-black">{tx("Csatlakoztasd a Spotifyt")}</h2>
      <p className="text-sm">{tx("Beolvasod a dal QR-kódját, és a zene innen elindul, anélkül hogy átmennél a Spotifyba. Ehhez Spotify Premium előfizetés kell.")}</p>
      <Button size="lg" onClick={connect}><Music2 aria-hidden />{tx("Spotify csatlakoztatása")}</Button>
    </Card>
  );

  const scan = () => { unlock(); setStatus({ kind: "scanning" }); };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-(--page-gap)">
      <Card className="items-center gap-4 p-5 text-center">
        {scanning ? (
          <>
            <div className="relative aspect-square w-full overflow-hidden rounded-lg border-2 border-primary bg-muted">
              <video ref={videoRef} muted playsInline aria-label={tx("A kamera képe")} className="size-full object-cover" />
              <span aria-hidden className="pointer-events-none absolute inset-[15%] rounded-lg border-2 border-primary/80" />
            </div>
            <p role="status" className="text-sm font-bold">{tx("Tartsd a QR-kódot a keretbe.")}</p>
            <Button variant="outline" onClick={() => setStatus({ kind: "idle" })}><CameraOff aria-hidden />{tx("Kamera leállítása")}</Button>
          </>
        ) : status.kind === "loaded" ? (
          <>
            <Disc size={144} spin={status.playing} spinDuration="6s" />
            {/* No title or artist here: naming the song would give the round away. */}
            <p role="status" className="text-lg font-black">
              {!status.playing ? (status.device ? tx("Szünetel") : tx("Koppints a lejátszáshoz"))
                : status.device ? tx("Szól innen: {0}", { "0": status.device }) : tx("Szól a zene")}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button size="lg" onClick={async () => show(await toggle())}>
                {status.playing ? <><Pause aria-hidden />{tx("Szünet")}</> : <><Play aria-hidden />{tx("Lejátszás")}</>}
              </Button>
              <Button size="lg" variant="outline" onClick={scan}><ScanLine aria-hidden />{tx("Következő kód")}</Button>
            </div>
          </>
        ) : (
          <>
            <Disc size={144} spin={status.kind === "starting"} spinDuration="2s" />
            {status.kind === "starting" ? <p role="status" className="text-lg font-black">{tx("Indítom a zenét…")}</p> : (
              <>
                {status.kind === "error"
                  ? <p role="alert" className="text-sm font-bold">{status.message}</p>
                  : <p className="text-sm font-semibold">{tx("Olvasd be a dal QR-kódját, és a zene elindul.")}</p>}
                <div className="flex flex-wrap justify-center gap-3">
                  <Button size="lg" onClick={scan}><Camera aria-hidden />{tx("Kamera indítása")}</Button>
                  {status.kind === "error" && track && !status.login && (
                    <Button size="lg" variant="outline" onClick={async () => {
                      unlock();
                      setStatus({ kind: "starting" });
                      show(await play(track, target));
                    }}><RefreshCw aria-hidden />{tx("Újrapróbálás")}</Button>
                  )}
                  {status.kind === "error" && status.login && <Button size="lg" variant="secondary" onClick={connect}>{tx("Spotify újracsatlakoztatása")}</Button>}
                </div>
              </>
            )}
          </>
        )}
      </Card>

      <Card className="gap-4 p-5">
        <Field label={tx("Honnan szóljon?")}>
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Select value={target} onValueChange={setTarget} options={[
                { value: "auto", label: tx("Automatikus") },
                { value: "here", label: tx("Ebből a böngészőből") },
                ...devices.filter(device => device.name !== "Music Game Player").map(device => ({ value: device.id, label: device.name })),
              ]} />
            </div>
            <IconButton label={tx("Eszközök frissítése")} onClick={() => void refreshDevices()}><RefreshCw aria-hidden /></IconButton>
          </div>
        </Field>
        <form className="flex flex-col gap-3" onSubmit={event => {
          event.preventDefault();
          if (!link.trim() || status.kind === "starting") return;
          unlock();
          void open(link);
        }}>
          <Field label={tx("Vagy illeszd be a dal Spotify-linkjét")}>
            <Input value={link} onChange={event => setLink(event.target.value)} placeholder="https://open.spotify.com/track/…" inputMode="url" />
          </Field>
          <Button type="submit" variant="secondary" className="w-fit" disabled={!link.trim() || status.kind === "starting"}>
            <Play aria-hidden />{tx("Link lejátszása")}
          </Button>
        </form>
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
          <li>{tx("Spotify Premium előfizetés kell hozzá.")}</li>
          <li>{tx("iPhone-on a böngésző kérheti, hogy a beolvasás után még koppints a Lejátszás gombra.")}</li>
          <li>{tx("Ha lezárod a telefont, a böngészőből szóló zene megállhat. Ha ez zavar, válaszd fent a telefonod Spotify appját; ehhez az app legyen nemrég megnyitva.")}</li>
        </ul>
      </Card>
    </div>
  );
}
