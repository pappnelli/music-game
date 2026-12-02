"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { ReactQRCode } from "@lglab/react-qr-code";
import AppShell from "@/components/shell/AppShell";
import SongReportForm from "@/components/SongReportForm";
import ClipPlayer from "@/components/ClipPlayer";
import { TeamDisc } from "@/components/Disc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { messageOf, RequestError } from "@/lib/playerClient";
import { roomApi, lastRoomKey } from "@/lib/roomClient";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import { TEAM_COLORS, TEAM_NAME_CLASS, teamNameGlowStyle } from "@/lib/teamColors";
import { describePosition } from "@/lib/timelinePosition";
import { haptic, useOnline, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
import FullscreenButton from "@/components/pwa/FullscreenButton";
import { WifiOff } from "lucide-react";
import SongCard from "../game/components/gameplaytimeline/SongCard";
import QRCodeDisplay from "../game/components/controldashboard/QRCodeDisplay";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";

const colorNames = [msg("Piros"), msg("Kék"), msg("Zöld"), msg("Sárga"), msg("Lila"), msg("Narancs"), msg("Rózsaszín"), msg("Cián"), msg("Lime"), msg("Fehér")];
const selectStyle = "min-h-11 rounded-lg border-2 border-border bg-background px-3";

function Invite({ url }: { url: string }) {
  const tx = useT();
  return <Dialog>
    <DialogTrigger asChild><Button>{tx("Játékosok meghívása")}</Button></DialogTrigger>
    <DialogContent className="max-w-sm items-center justify-items-center text-center">
      <DialogTitle>{tx("Olvasd be a csatlakozáshoz")}</DialogTitle>
      <div className="max-w-full rounded-lg bg-[#fdf6ff] p-5">
        <ReactQRCode value={url} size={216} level="M" svgProps={{ style: { maxWidth: "100%", height: "auto" } }} />
      </div>
      <DialogDescription>{tx("Olvasd be a kódot a csapat telefonjával.")}</DialogDescription>
      <a href={url} className="break-all text-sm underline">{url}</a>
    </DialogContent>
  </Dialog>;
}

export default function RoomClient({ id }: { id: string }) {
  const tx = useT();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [bonus, setBonus] = useState("");
  const accept = useCallback((next: RoomView) => {
    setRoom(old => old && old.revision > next.revision ? old : next);
    setConnected(true);
    if (next.host || next.teamId) localStorage.setItem(lastRoomKey, next.id);
  }, []);
  useEffect(() => {
    let live = true, loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const next = await roomApi<RoomView>(id);
        if (live) accept(next);
      } catch (e) {
        if (live) {
          setConnected(false);
          if (e instanceof RequestError && [403, 404].includes(e.status)) {
            setRoom(null);
            setError(messageOf(e));
          }
        }
      } finally { loading = false; }
    }
    const offline = () => setConnected(false);
    void refresh();
    const timer = setInterval(refresh, 1200);
    window.addEventListener("offline", offline);
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      clearInterval(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [id, accept]);

  async function submit(data: object, feel = false) {
    if (!room || !connected || busy) return;
    setBusy(true);
    setError("");
    try {
      const next = await roomApi<RoomView>(id, data);
      accept(next);
      if (feel) haptic("tap");
      // Only the shared display makes noise, after the host's reveal and on a win.
      const action = "action" in data ? data.action : undefined;
      if (next.host && action === "reveal") playSound(next.roundWinnerId ? "success" : "error");
      if (next.host && action === "next" && next.status === "finished" && next.winnerIds.length) playSound("win");
    }
    catch (e) {
      if (feel) haptic("error");
      setError(e instanceof RequestError ? messageOf(e) : tx("A válasz nem érkezett meg. Kapcsolódás után ellenőrizd a lépést."));
      if (!(e instanceof RequestError)) setConnected(false);
    } finally { setBusy(false); }
  }
  function command(action: RoomCommand["action"], fields: Partial<Pick<RoomCommand, "position" | "tokenWinnerId">> = {}) {
    // Phones feel their own moves (place, steal, withdraw); the shared display stays silent.
    const feel = !room!.host && ["place", "steal", "withdraw"].includes(action);
    return submit({ action, round: room!.round, revision: room!.revision, ...fields }, feel);
  }
  const online = useOnline();
  // The shared display must not dim during the party; phones stay awake while a game runs.
  useWakeLock(!!room && room.status !== "finished" && (room.host || room.status === "playing"));
  const disabled = busy || !connected;
  const active = room?.teams.find(t => t.id === room.currentTeamId);
  const mine = room?.teams.find(t => t.id === room.teamId);
  const cards = [...(active?.cards ?? [])].sort((a, b) => a.year - b.year);
  const placesCard = !!mine && mine.id === active?.id;
  const ownToken = room?.tokens.find(t => t.teamId === mine?.id);
  const canMove = mine && (placesCard || ownToken || mine.tokens > 0);
  const availableColors = TEAM_COLORS.filter(c => !room?.teams.some(t => t.color === c));
  const chosenColor = availableColors.includes(color) ? color : availableColors[0];
  const winner = room?.teams.find(t => t.id === room.roundWinnerId);

  // The room is a game screen on both the shared display and the phones: focused header only.
  return <AppShell focus title={tx("Buliszoba")} help="room" back="/" backLabel={tx("Kilépés a főoldalra")} width="wide"
    actions={room?.host ? <>
      {room.status === "lobby" && <Invite url={location.origin + "/buliszoba/" + id} />}
      <FullscreenButton />
    </> : undefined}>
      {!connected && (room && !room.host
        // On a phone a lost connection means its moves are not reaching the room: say it loudly.
        ? <div role="status" aria-live="assertive" className="sticky top-[calc(4.5rem+env(safe-area-inset-top))] z-20 flex items-center gap-3 rounded-[1.1rem] border-2 border-destructive bg-destructive p-3 font-black text-destructive-foreground shadow-[0_4px_0_0_color-mix(in_oklch,var(--destructive),black_30%)]">
            <WifiOff className="size-5 shrink-0" aria-hidden />
            <span>{online
              ? tx("Kapcsolódás a szobához… A lépéseid addig nem jutnak el a közös kijelzőre.")
              : tx("Kapcsolódás a szobához, amint visszajön az internet. Addig a lépéseid nem jutnak el a közös kijelzőre.")}</span>
          </div>
        : <p role="status">{tx("Kapcsolódás a szobához…")}</p>)}
      {error && <p role="alert">{error}</p>}
      {room && <div data-testid="room-state" data-round={room.round} data-revision={room.revision} className="grid gap-5">
        {room.status === "join" ? <Card className="mx-auto w-full max-w-md p-5">
          <h2 className="text-xl font-black">{tx("Csatlakozás csapatként")}</h2>
          <form className="grid gap-4" onSubmit={e => { e.preventDefault(); void submit({ action: "join", team: { name, color: chosenColor } }); }}>
            <label>{tx("Csapatnév")}<Input value={name} maxLength={120} onChange={e => setName(e.target.value)} required /></label>
            <label className="grid gap-1">{tx("Csapatszín")}<select className={selectStyle} value={chosenColor ?? ""} onChange={e => setColor(e.target.value)}>
              {availableColors.map(c => <option key={c} value={c}>{colorNames[TEAM_COLORS.indexOf(c)]}</option>)}
            </select></label>
            <Button disabled={disabled || !name.trim() || room.teams.length >= room.capacity}>{tx("Csatlakozás")}</Button>
            {room.teams.length >= room.capacity && <p>{tx("A szoba megtelt.")}</p>}
          </form>
        </Card> : <>
          <p className="text-sm font-bold">{tx(room.deckName ?? "")}{room.version && " · v" + room.version} · {room.host ? tx("Közös kijelző") : mine?.name}</p>
          {room.status === "lobby" && <Card className="p-5">
            <h2 className="text-xl font-black">{tx("Várakozás a csapatokra")}</h2>
            <p>{tx("{0} / {1} csapat csatlakozott.", { "0": room.teams.length, "1": room.capacity })}</p>
            {room.host && <Button disabled={disabled || room.teams.length < 2} onClick={() => command("start")}>{tx("Játék indítása")}</Button>}
          </Card>}
          {room.status === "playing" && active && <Card className="min-w-0 p-5">
            <h2 className="text-xl font-black">{tx("{0}. kör ·", { "0": room.round })}{" "}<span style={teamNameGlowStyle(active.color)}>{active.name}</span></h2>
            <p>{room.solution ? tx("Felfedett kör") : room.host ? "A csapatok a telefonjukon tippelnek." :
              placesCard ? tx("Válaszd ki a dal helyét.") : tx("Helyezz lopótokent egy szabad helyre.")}</p>
            <div className="flex items-center gap-3 overflow-x-auto py-4" aria-label={tx("Aktív idővonal")}>
              {Array.from({ length: cards.length + 1 }, (_, i) => {
                const token = room.tokens.find(t => t.position === i);
                const occupant = room.cardPosition === i ? active : room.teams.find(t => t.id === token?.teamId);
                return <Fragment key={i}>
                  <Button variant={occupant ? "default" : "outline"} className="h-auto min-h-12 shrink-0 flex-col gap-0"
                    data-slot-index={i} disabled={disabled || !!room.solution || !!occupant || !canMove}
                    onClick={() => command(placesCard ? "place" : "steal", { position: i })}>
                    {describePosition(i, cards, tx)}{occupant && <span>{token ? tx("Lopás") : tx("Tipp")} · {occupant.name}</span>}
                  </Button>
                  {cards[i] && <SongCard size="medium" song={cards[i]} />}
                </Fragment>;
              })}
            </div>
            {!room.solution && mine && (ownToken || (placesCard && room.cardPosition !== null)) &&
              <Button variant="outline" disabled={disabled} onClick={() => command("withdraw")}>{tx("Visszavétel")}</Button>}
            {room.solution && <>
              <SongCard song={room.solution} />
              {!room.solution.audioSrc && <SongReportForm key={room.solution.id} song={room.solution} />}
              <p>{winner ? tx("{0} nyerte a kört.", { "0": winner.name }) : tx("Senki sem találta el.")}</p>
              {room.memory && <p>{room.memory}</p>}
            </>}
            {room.host && (room.solution ? <>
              <label className="grid gap-1">{tx("Bónusztoken")}<select className={selectStyle} value={bonus} onChange={e => setBonus(e.target.value)}>
                <option value="">{tx("Senki")}</option>{room.teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select></label>
              <Button disabled={disabled} onClick={() => { void command("next", { tokenWinnerId: bonus || null }); setBonus(""); }}>{tx("Következő kör")}</Button>
            </> : <>
              {room.playback?.audioSrc ? <ClipPlayer key={room.round} src={room.playback.audioSrc} /> :
                <div className="max-w-48"><p>{tx("Dal lejátszása")}</p><QRCodeDisplay spotifyId={room.playback?.spotifyId} color={active.color} /></div>}
              <div className="flex flex-wrap gap-2">
                <Button disabled={disabled || room.cardPosition === null} onClick={() => command("reveal")}>{tx("Felfedés")}</Button>
                <Button variant="outline" disabled={disabled} onClick={() => command("swap")}>{tx("Dalcsere")}</Button>
                <Button variant="outline" disabled={disabled || (room.cardPosition === null && !room.tokens.length)} onClick={() => command("reset")}>{tx("Tippek visszavétele")}</Button>
              </div>
            </>)}
          </Card>}
          {room.status === "finished" && <h2 className="text-2xl font-black">{room.winnerIds.length
            ? tx("Győztes · {0}", { "0": room.teams.filter(t => room.winnerIds.includes(t.id)).map(t => t.name).join(", ") })
            : tx("Elfogytak a dalok")}</h2>}
          <Card className="min-w-0 p-5"><h2 className="font-black uppercase">{tx("Csapatok")}</h2>
            {room.teams.map(t => <div key={t.id} className="grid min-w-0 gap-2 border-t border-border py-2">
              <div className="flex flex-wrap items-center gap-2"><TeamDisc team={t} size={32} />
                <span className={TEAM_NAME_CLASS + " break-all"} style={teamNameGlowStyle(t.color)}>{t.name}</span>
                <span>{tx("{0} kártya · {1} token", { "0": t.cards.length, "1": t.tokens })}</span>
              </div>
              {room.status === "finished" && <div className="flex gap-3 overflow-x-auto pb-2">{[...t.cards].sort((a,b) => a.year-b.year)
                .map(s => <SongCard key={s.id} size="medium" song={s} />)}</div>}
            </div>)}
          </Card>
        </>}
      </div>}
  </AppShell>;
}
