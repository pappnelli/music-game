"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import AppShell from "@/components/shell/AppShell";
import SongReportForm from "@/components/SongReportForm";
import { SpotifyPlayerProvider } from "@/components/SpotifyPlayerProvider";
import { TeamDisc } from "@/components/Disc";
import Confetti from "@/components/game-fx/Confetti";
import FlipReveal from "@/components/game-fx/FlipReveal";
import { flyToken } from "@/components/game-fx/flyToken";
import StickyActionBar from "@/components/layout/sticky-action-bar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { messageOf, RequestError } from "@/lib/playerClient";
import { roomApi, lastRoomKey } from "@/lib/roomClient";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import { TEAM_COLORS, teamNameGlowStyle } from "@/lib/teamColors";
import { haptic, useOnline, useWakeLock } from "@/lib/device";
import { playSound } from "@/lib/sounds";
import { useFullscreenTool, useTvModeTool } from "@/components/shell/headerTools";
import { Eye, RefreshCcw, SkipForward, Undo2, Volume2, VolumeX, WifiOff } from "lucide-react";
import SongCard from "../game/components/gameplaytimeline/SongCard";
import { useT } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";
import RoomBattle from "./RoomBattle";
import RoomBoard from "./RoomBoard";
import RoomEnd from "./RoomEnd";
import RoomInvite from "./RoomInvite";
import RoomLobby from "./RoomLobby";
import RoomMusic from "./RoomMusic";
import RoomTeams from "./RoomTeams";
import RoomBuzzer, { BuzzerSwitch } from "./RoomBuzzer";
import { colorNames } from "./roomColors";

type Fields = Partial<Pick<RoomCommand, "position" | "tokenWinnerId" | "year" | "teamId" | "on">>;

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
    setRoom(old => old && (old.revision > next.revision
      || (old.revision === next.revision && (old.buzzer?.seq ?? 0) > (next.buzzer?.seq ?? 0))) ? old : next);
    setConnected(true);
    if (next.host || next.teamId) localStorage.setItem(lastRoomKey, next.id);
  }, []);
  // While a song can be stopped, the music has to fall silent quickly on every phone.
  const [quick, setQuick] = useState(false);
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
    const timer = setInterval(refresh, quick ? 600 : 1200);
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
  }, [id, accept, quick]);
  const stoppable = !!room?.buzzer?.on && room.status === "playing" && !room.solution;
  if (stoppable !== quick) setQuick(stoppable);

  async function submit(data: object, feel = false) {
    if (!room || !connected || busy) return false;
    setBusy(true);
    setError("");
    try {
      const next = await roomApi<RoomView>(id, data);
      accept(next);
      if (feel) haptic("tap");
      // Only the device running the game makes noise, after the host's reveal and on a win.
      const action = "action" in data ? data.action : undefined;
      if (next.host && action === "reveal") playSound(next.roundWinnerId ? "success" : "error");
      // With a play-off the winner is known only once it is over.
      const decides = action === "next" || action === "battleNext" || action === "battleSkip";
      if (next.host && decides && next.status === "finished" && !next.battle && next.winnerIds.length) playSound("win");
      return true;
    }
    catch (e) {
      if (feel) haptic("error");
      setError(e instanceof RequestError ? messageOf(e) : tx("A válasz nem érkezett meg. Kapcsolódás után ellenőrizd a lépést."));
      if (!(e instanceof RequestError)) setConnected(false);
      return false;
    } finally { setBusy(false); }
  }
  function command(action: RoomCommand["action"], fields: Fields = {}) {
    // Phones feel their own moves (place, steal, withdraw); the shared display stays silent.
    const feel = !!room!.teamId && ["place", "steal", "withdraw"].includes(action);
    return submit({ action, round: room!.round, revision: room!.revision, ...fields }, feel);
  }
  const online = useOnline();
  // The shared display must not dim during the party; phones stay awake while a game runs.
  useWakeLock(!!room && (!!room.battle || (room.status !== "finished" && (room.host || room.status === "playing"))));
  const disabled = busy || !connected;
  const host = !!room?.host;
  /** The shared display: it runs the game without playing in it. */
  const display = host && !room?.teamId;
  const active = room?.teams.find(t => t.id === room.currentTeamId);
  const mine = room?.teams.find(t => t.id === room.teamId);
  const placesCard = !!mine && mine.id === active?.id;
  const ownToken = room?.tokens.find(t => t.teamId === mine?.id);
  const locked = !!room && !room.skipped && room.cardPosition !== null && room.tokens.length > 0;
  const canWithdraw = !!room && !room.solution && !!mine && (!!ownToken || (placesCard && room.cardPosition !== null && !locked));
  const availableColors = TEAM_COLORS.filter(c => !room?.teams.some(t => t.color === c));
  const chosenColor = availableColors.includes(color) ? color : availableColors[0];
  const winner = room?.teams.find(t => t.id === room.roundWinnerId);
  const url = typeof location === "undefined" ? "" : location.origin + "/buliszoba/" + id;
  const playing = room?.status === "playing" && !!active;
  const hears = display || (!!room?.teamId && !!room.speakers?.includes(room.teamId));
  const music = room?.playback ?? room?.battle?.playback;

  async function move(teamId: string, position: number, slot: Element | null) {
    const moved = room!.teams.find(t => t.id === teamId);
    if (await command(teamId === room!.currentTeamId ? "place" : "steal", { position, teamId: display ? teamId : undefined }) && !display && moved) flyToken(slot, sky.current, moved.color);
  }

  const skippable = playing && !room.solution && !room.skipped && room.cardPosition === null;
  const withdraw = canWithdraw && <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("withdraw")}><Undo2 />{tx("Visszavétel")}</Button>;

  // The thumb-reach actions of the current step: the host's, and a team's on its phone.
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
      <Button size="lg" disabled={disabled || (room.cardPosition === null && !room.skipped)} onClick={() => void command("reveal")}><Eye />{tx("Felfedés")}</Button>
      {withdraw}
      {skippable && <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("skip")}><SkipForward />{tx("Kör átugrása")}</Button>}
      <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("swap")}><RefreshCcw />{tx("Dalcsere")}</Button>
      {display && <Button size="lg" variant="outline" disabled={disabled || (room.cardPosition === null && !room.tokens.length && !room.skipped)} onClick={() => void command("reset")}><Undo2 />{tx("Tippek visszavétele")}</Button>}
    </>}
  </StickyActionBar>;
  else if (playing && (canWithdraw || (placesCard && skippable))) bar = <StickyActionBar className="flex-wrap justify-center">
    {withdraw}
    {placesCard && skippable && <Button size="lg" variant="outline" disabled={disabled} onClick={() => void command("skip")}><SkipForward />{tx("Nem tudom, átadom a kört")}</Button>}
  </StickyActionBar>;

  let instruction = "";
  if (playing) {
    if (room.solution) instruction = tx("Felfedett kör");
    else if (room.skipped) instruction = tx("A kört átugrották: a lopótokenek sorrend nélkül mehetnek.");
    else if (room.cardPosition === null) instruction = placesCard ? tx("Te jössz: válaszd ki a dal helyét.") : tx("Várjuk, hogy {0} tippeljen. Utána jöhetnek a lopótokenek.", { "0": active.name });
    else if (placesCard) instruction = locked ? tx("A tipped rögzült, mert már érkezett lopótoken.") : tx("A tipped megvan. Amíg nincs lopótoken, még áthelyezheted.");
    else instruction = display ? tx("Jöhetnek a lopótokenek, telefonról vagy innen.") : tx("Ha szerinted máshová való, tegyél oda lopótokent.");
  }

  const phones = room?.mode === "phones";
  const seated = !!room && room.status !== "join";

  // The room is a game screen on both the shared display and the phones: focused header only.
  return <SpotifyPlayerProvider active={seated && hears}>
  <AppShell focus homeLink={room?.status !== "playing"} title={tx("Buliszoba")} help="room" back="/" backLabel={tx("Kilépés a főoldalra")}
    width={display || room?.status === "finished" ? "full" : "wide"}
    mainClassName="gap-3 py-4"
    actions={display && room?.status === "lobby" ? <RoomInvite id={id} url={url} /> : undefined}
    tools={display ? [tvTool, fullscreenTool] : undefined}
    bottomBar={bar}>
      <span ref={sky} aria-hidden className="pointer-events-none fixed top-0 left-1/2 h-1 w-1" />
      {!connected && (room && !display
        // On a phone a lost connection means its moves are not reaching the room: say it loudly.
        ? <div role="status" aria-live="assertive" className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-20 flex items-center gap-3 rounded-lg border-2 border-destructive bg-destructive p-3 font-black text-destructive-foreground shadow-press-md shadow-destructive-deep">
            <WifiOff className="size-5 shrink-0" aria-hidden />
            <span>{online
              ? tx("Kapcsolódás a szobához… A lépéseid addig nem jutnak el a többiekhez.")
              : tx("Kapcsolódás a szobához, amint visszajön az internet. Addig a lépéseid nem jutnak el a többiekhez.")}</span>
          </div>
        : <p role="status">{tx("Kapcsolódás a szobához…")}</p>)}
      {error && <p role="alert" className="rounded-md border-2 border-destructive bg-destructive/10 px-3 py-2 text-sm font-bold">{error}</p>}
      {room && <div data-testid="room-state" data-round={room.round} data-revision={room.revision}
        className="flex min-w-0 flex-col gap-3">
        {room.status === "join" ? <Card className="mx-auto w-full max-w-md gap-4 p-5 animate-pop-in">
          <div className="flex items-center gap-3">
            <TeamDisc team={{ name, color: chosenColor }} size={52} />
            <h2 className="text-xl font-black">{tx("Csatlakozás csapatként")}</h2>
          </div>
          {phones && <p className="text-sm font-semibold text-muted-foreground">{tx("Ebben a szobában mindenki a saját telefonján játszik, és a zene nálad is szól.")}</p>}
          <form id="room-join" className="grid gap-4" onSubmit={e => { e.preventDefault(); void submit({ action: "join", team: { name, color: chosenColor } }); }}>
            <Field label={tx("Csapatnév")}>
              <Input value={name} maxLength={120} onChange={e => setName(e.target.value)} required />
            </Field>
            <Field label={tx("Csapatszín")}>
              <Select value={chosenColor ?? ""} onValueChange={setColor}
                options={availableColors.map(c => ({ value: c, label: tx(colorNames[TEAM_COLORS.indexOf(c)]), color: c }))} />
            </Field>
            {room.teams.length >= room.capacity && <p className="text-sm font-bold">{tx("A szoba megtelt.")}</p>}
          </form>
        </Card> : <>
          {room.status === "playing" && <RoomBuzzer room={room} connected={connected} hears={hears} onView={accept} onError={setError} />}
          {room.status !== "finished" && <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm font-bold text-muted-foreground">
              {mine && <TeamDisc team={mine} size={24} />}
              {tx(room.deckName ?? "")}{room.version ? " · v" + room.version : ""} · {display ? tx("Közös kijelző") : mine?.name}
            </p>
            {mine && <Button size="sm" variant={hears ? "secondary" : "outline"} aria-pressed={hears} disabled={disabled}
              onClick={() => void command("music", { on: !hears })}>
              {hears ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />}{tx("A zene nálam szól")}
            </Button>}
            {host && <BuzzerSwitch room={room} onView={accept} onError={setError} disabled={disabled} />}
          </div>}

          {room.status === "lobby" && <>
            <RoomLobby room={room} url={url} />
            {!display && <div className="flex flex-col items-center gap-2 text-center">
              <RoomInvite id={id} url={url} size={phones ? "xl" : undefined} />
              <p className="max-w-prose text-sm font-semibold text-muted-foreground">
                {host ? tx("Ha mindenki itt van, indítsd el a játékot.") : phones ? tx("A szoba nyitója indítja el a játékot.") : tx("A játékot a közös kijelzőről indítjátok.")}
              </p>
            </div>}
          </>}

          {playing && <>
            <div className="text-center">
              <h2 className={cn("font-black tracking-tight text-balance", display ? "text-3xl fit:text-5xl [@media(max-height:50rem)]:text-3xl!" : "text-2xl")}>
                {tx("{0}. kör ·", { "0": room.round })}{" "}<span style={teamNameGlowStyle(active.color)}>{active.name}</span>
              </h2>
              <p role="status" className={cn("font-bold text-balance text-muted-foreground", display && "fit:text-xl")}>{instruction}</p>
            </div>

            {room.solution && <Card className="mx-auto w-full max-w-xl min-w-0 items-center gap-3 p-4 text-center">
              <FlipReveal><SongCard song={room.solution} /></FlipReveal>
              <p className="text-lg font-black" style={teamNameGlowStyle(winner?.color)}>{winner ? tx("{0} nyerte a kört.", { "0": winner.name }) : tx("Senki sem találta el.")}</p>
              {winner && <Confetti key={room.round} color={winner.color} />}
              {room.memory && <p className="max-w-prose text-sm font-semibold">{room.memory}</p>}
              {!room.solution.audioSrc && <SongReportForm key={room.solution.id} song={room.solution} />}
            </Card>}
          </>}

          {/* One place for the music through the round, the reveal and the play-off, so it is never restarted by a re-layout. */}
          {hears && music && <div className={cn("mx-auto w-full min-w-0", display ? "max-w-sm [container-type:inline-size]" : "max-w-md")}>
            <RoomMusic playback={music} color={active?.color} qr={display && !room.solution} />
          </div>}

          {playing && <>
            <RoomBoard room={room} disabled={disabled} onMove={(teamId, position, slot) => void move(teamId, position, slot)} />
            <section className="flex min-w-0 flex-col gap-2">
              <h2 className="t-section">{tx("Csapatok")}</h2>
              <RoomTeams room={room} className={cn("sm:grid-cols-2", display && "fit:grid-cols-3")} />
            </section>
          </>}

          {room.battle && <RoomBattle room={room} disabled={disabled} command={command} />}

          {room.status === "finished" && !room.battle && <RoomEnd room={room} />}
        </>}
      </div>}
  </AppShell>
  </SpotifyPlayerProvider>;
}
