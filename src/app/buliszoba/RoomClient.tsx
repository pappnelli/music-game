"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AppShell from "@/components/shell/AppShell";
import SongReportForm from "@/components/SongReportForm";
import ClipPlayer from "@/components/ClipPlayer";
import Disc, { TeamDisc } from "@/components/Disc";
import Confetti from "@/components/game-fx/Confetti";
import FlipReveal from "@/components/game-fx/FlipReveal";
import { flyToken } from "@/components/game-fx/flyToken";
import StickyActionBar from "@/components/layout/sticky-action-bar";
import { TimelineFrame } from "@/components/timeline/Board";
import Timeline from "@/components/timeline/Timeline";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { messageOf, RequestError } from "@/lib/playerClient";
import { roomApi, lastRoomKey } from "@/lib/roomClient";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import { TEAM_COLORS, teamNameGlowStyle } from "@/lib/teamColors";
import { describePosition } from "@/lib/timelinePosition";
import { haptic, useOnline, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
import { useFullscreenTool, useTvModeTool } from "@/components/shell/headerTools";
import { Eye, RefreshCcw, Undo2, WifiOff } from "lucide-react";
import SongCard from "../game/components/gameplaytimeline/SongCard";
import QRCodeDisplay from "../game/components/controldashboard/QRCodeDisplay";
import Podium from "../end/components/Podium";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/core";
import { cn } from "@/lib/utils";
import RoomLobby, { JoinCode } from "./RoomLobby";
import RoomSlot from "./RoomSlot";
import RoomTeams from "./RoomTeams";

const colorNames = [msg("Piros"), msg("Kék"), msg("Zöld"), msg("Sárga"), msg("Lila"), msg("Narancs"), msg("Rózsaszín"), msg("Cián"), msg("Lime"), msg("Fehér")];

function Invite({ url }: { url: string }) {
  const tx = useT();
  return <Dialog>
    <DialogTrigger asChild><Button>{tx("Játékosok meghívása")}</Button></DialogTrigger>
    <DialogContent className="max-w-sm items-center justify-items-center text-center">
      <DialogTitle>{tx("Olvasd be a csatlakozáshoz")}</DialogTitle>
      <JoinCode url={url} className="max-w-64" />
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
  // Where a phone's guess flies to: up, towards the shared display.
  const sky = useRef<HTMLSpanElement>(null);
  const tvTool = useTvModeTool();
  const fullscreenTool = useFullscreenTool();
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
    if (!room || !connected || busy) return false;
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
      return true;
    }
    catch (e) {
      if (feel) haptic("error");
      setError(e instanceof RequestError ? messageOf(e) : tx("A válasz nem érkezett meg. Kapcsolódás után ellenőrizd a lépést."));
      if (!(e instanceof RequestError)) setConnected(false);
      return false;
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
  const canMove = !!mine && (placesCard || !!ownToken || mine.tokens > 0);
  const canWithdraw = !!room && !room.solution && !!mine && (!!ownToken || (placesCard && room.cardPosition !== null));
  const availableColors = TEAM_COLORS.filter(c => !room?.teams.some(t => t.color === c));
  const chosenColor = availableColors.includes(color) ? color : availableColors[0];
  const winner = room?.teams.find(t => t.id === room.roundWinnerId);
  const url = typeof location === "undefined" ? "" : location.origin + "/buliszoba/" + id;
  const host = !!room?.host;
  const playing = room?.status === "playing" && !!active;

  async function guess(position: number) {
    const slot = document.querySelector(`[data-slot-index="${position}"]`);
    if (await command(placesCard ? "place" : "steal", { position }) && !room?.host && mine) flyToken(slot, sky.current, mine.color);
  }

  // The thumb-reach actions of the current step: the host's on the shared display, a team's on its phone.
  let bar = null;
  if (room?.status === "join") bar = <StickyActionBar className="justify-center">
    <Button type="submit" form="room-join" size="xl" className="w-full max-w-md" disabled={disabled || !name.trim() || room.teams.length >= room.capacity}>{tx("Csatlakozás")}</Button>
  </StickyActionBar>;
  else if (room?.status === "lobby" && host) bar = <StickyActionBar className="justify-center">
    <Button size="xl" className="w-full max-w-md" disabled={disabled || room.teams.length < 2} onClick={() => void command("start")}>{tx("Játék indítása")}</Button>
  </StickyActionBar>;
  else if (playing && host) bar = <StickyActionBar className="flex-wrap justify-center">
    {room.solution ? <>
      <span aria-hidden className="text-sm font-bold">{tx("Bónusztoken")}</span>
      <Select aria-label={tx("Bónusztoken")} className="w-56" value={bonus} onValueChange={setBonus}
        options={[{ value: "", label: tx("Senki") }, ...room.teams.map(t => ({ value: t.id, label: t.name, color: t.color }))]} />
      <Button size="lg" disabled={disabled} onClick={() => { void command("next", { tokenWinnerId: bonus || null }); setBonus(""); }}>{tx("Következő kör")}</Button>
    </> : <>
      <Button size="lg" disabled={disabled || room.cardPosition === null} onClick={() => void command("reveal")}><Eye />{tx("Felfedés")}</Button>
      <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("swap")}><RefreshCcw />{tx("Dalcsere")}</Button>
      <Button size="lg" variant="outline" disabled={disabled || (room.cardPosition === null && !room.tokens.length)} onClick={() => void command("reset")}><Undo2 />{tx("Tippek visszavétele")}</Button>
    </>}
  </StickyActionBar>;
  else if (playing && canWithdraw) bar = <StickyActionBar className="justify-center">
    <Button size="xl" variant="outline" className="w-full max-w-md" disabled={disabled} onClick={() => void command("withdraw")}><Undo2 />{tx("Visszavétel")}</Button>
  </StickyActionBar>;

  // The room is a game screen on both the shared display and the phones: focused header only.
  return <AppShell focus title={tx("Buliszoba")} help="room" back="/" backLabel={tx("Kilépés a főoldalra")}
    width={host ? "full" : "wide"} fill={host && playing ? "board" : undefined}
    mainClassName={cn("gap-3 py-4", host && playing && "tall:overflow-y-auto")}
    actions={host && room?.status === "lobby" ? <Invite url={url} /> : undefined}
    tools={host ? [tvTool, fullscreenTool] : undefined}
    bottomBar={bar}>
      <span ref={sky} aria-hidden className="pointer-events-none fixed top-0 left-1/2 h-1 w-1" />
      {!connected && (room && !room.host
        // On a phone a lost connection means its moves are not reaching the room: say it loudly.
        ? <div role="status" aria-live="assertive" className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 flex items-center gap-3 rounded-lg border-2 border-destructive bg-destructive p-3 font-black text-destructive-foreground shadow-press-md shadow-destructive-deep">
            <WifiOff className="size-5 shrink-0" aria-hidden />
            <span>{online
              ? tx("Kapcsolódás a szobához… A lépéseid addig nem jutnak el a közös kijelzőre.")
              : tx("Kapcsolódás a szobához, amint visszajön az internet. Addig a lépéseid nem jutnak el a közös kijelzőre.")}</span>
          </div>
        : <p role="status">{tx("Kapcsolódás a szobához…")}</p>)}
      {error && <p role="alert" className="rounded-md border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm font-bold">{error}</p>}
      {room && <div data-testid="room-state" data-round={room.round} data-revision={room.revision}
        className={cn("flex min-w-0 flex-col gap-3", host && room.status !== "finished" && "min-h-0 flex-1")}>
        {room.status === "join" ? <Card className="mx-auto w-full max-w-md gap-4 p-5 animate-pop-in">
          <div className="flex items-center gap-3">
            <TeamDisc team={{ name, color: chosenColor }} size={52} />
            <h2 className="text-xl font-black">{tx("Csatlakozás csapatként")}</h2>
          </div>
          <form id="room-join" className="grid gap-4" onSubmit={e => { e.preventDefault(); void submit({ action: "join", team: { name, color: chosenColor } }); }}>
            <Field label={tx("Csapatnév")}>
              <Input value={name} maxLength={120} onChange={e => setName(e.target.value)} required />
            </Field>
            <Field label={tx("Csapatszín")}>
              <Select value={chosenColor ?? ""} onValueChange={setColor}
                options={availableColors.map(c => ({ value: c, label: colorNames[TEAM_COLORS.indexOf(c)], color: c }))} />
            </Field>
            {room.teams.length >= room.capacity && <p className="text-sm font-bold">{tx("A szoba megtelt.")}</p>}
          </form>
        </Card> : <>
          <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold text-muted-foreground">
            {mine && !host && <TeamDisc team={mine} size={24} />}
            {tx(room.deckName ?? "")}{room.version ? " · v" + room.version : ""} · {host ? tx("Közös kijelző") : mine?.name}
          </p>

          {room.status === "lobby" && <RoomLobby room={room} url={url} />}

          {playing && <>
            <div className="text-center">
              <h2 className={cn("font-black tracking-tight text-balance", host ? "text-3xl fit:text-5xl [@media(max-height:50rem)]:text-3xl!" : "text-2xl")}>
                {tx("{0}. kör ·", { "0": room.round })}{" "}<span style={teamNameGlowStyle(active.color)}>{active.name}</span>
              </h2>
              <p role="status" className={cn("font-bold text-muted-foreground", host && "fit:text-xl")}>
                {room.solution ? tx("Felfedett kör") : host ? tx("A csapatok a telefonjukon tippelnek.") :
                  placesCard ? tx("Válaszd ki a dal helyét.") : tx("Helyezz lopótokent egy szabad helyre.")}
              </p>
            </div>

            <div className={cn("grid min-w-0 gap-3", host && "min-h-0 flex-1 grid-rows-[minmax(15rem,1fr)_auto] tablet-land:grid-rows-[minmax(0,1fr)] tablet-land:grid-cols-[minmax(0,1fr)_minmax(15rem,22rem)]")}>
              {(room.solution || host) && (
                <Card className={cn("min-w-0 items-center justify-center-safe gap-3 p-4 text-center", host && "min-h-60 overflow-y-auto [container-type:size] tablet-land:min-h-0")}>
                  {room.solution ? <>
                    {/* A low box on the shared display drops the record above the answer instead of scrolling. */}
                    <FlipReveal className={host ? "[@container(max-height:30rem)]:[&_[data-song-disc]]:hidden" : undefined}><SongCard song={room.solution} /></FlipReveal>
                    <p className="text-lg font-black" style={teamNameGlowStyle(winner?.color)}>{winner ? tx("{0} nyerte a kört.", { "0": winner.name }) : tx("Senki sem találta el.")}</p>
                    {winner && <Confetti key={room.round} color={winner.color} />}
                    {room.memory && <p className="max-w-prose text-sm font-semibold">{room.memory}</p>}
                    {!room.solution.audioSrc && <SongReportForm key={room.solution.id} song={room.solution} />}
                  </> : room.playback?.audioSrc ? <>
                    {/* Something to look at across the room while the clip plays. */}
                    <span aria-hidden className="flex shrink-0 [zoom:0.75] fit:[zoom:1] tv:[zoom:1.5] min-[160rem]:[zoom:1.8] [@container(max-height:13rem)]:hidden">
                      <Disc size={150} spin spinDuration="5s" colorA={active.color} colorB="var(--secondary)" />
                    </span>
                    <ClipPlayer key={room.round} src={room.playback.audioSrc} />
                  </> : <>
                    <p className="font-black">{tx("Dal lejátszása")}</p>
                    <QRCodeDisplay spotifyId={room.playback?.spotifyId} color={active.color} />
                  </>}
                </Card>
              )}
              {host && <RoomTeams room={room} className="tablet-land:min-h-0 tablet-land:overflow-y-auto" />}
            </div>

            <TimelineFrame>
              <Timeline color={active.color} label={tx("Aktív idővonal")} cards={cards} slot={i => {
                const token = room.tokens.find(t => t.position === i);
                const occupant = room.cardPosition === i ? active : room.teams.find(t => t.id === token?.teamId);
                return <RoomSlot index={i} position={describePosition(i, cards, tx)} occupant={occupant}
                  guess={token ? tx("Lopás") : tx("Tipp")} dimmed={!host && !canMove}
                  disabled={disabled || !!room.solution || !!occupant || !canMove}
                  onClick={() => void guess(i)} />;
              }} />
            </TimelineFrame>
          </>}

          {room.status === "finished" && <div className="flex flex-col items-center gap-3 text-center">
            {room.winnerIds.length > 0 && <Confetti color={room.teams.find(t => room.winnerIds.includes(t.id))?.color} />}
            <h2 className="text-3xl font-black text-balance fit:text-5xl animate-pop-in">{room.winnerIds.length
              ? tx("Győztes · {0}", { "0": room.teams.filter(t => room.winnerIds.includes(t.id)).map(t => t.name).join(", ") })
              : tx("Elfogytak a dalok")}</h2>
            <Podium teams={room.teams} winnerIds={room.winnerIds} />
          </div>}

          {(room.status === "finished" || (!host && playing)) && <section className="flex min-w-0 flex-col gap-2">
            <h2 className="t-section">{tx("Csapatok")}</h2>
            <RoomTeams room={room} className={cn(room.status === "finished" ? "fit:grid-cols-2" : "sm:grid-cols-2")} />
          </section>}
        </>}
      </div>}
  </AppShell>;
}
