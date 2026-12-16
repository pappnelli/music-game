"use client";

import { useEffect, useRef, useState } from "react";
import StopPanel, { useNow } from "@/components/buzzer/StopPanel";
import { Switch } from "@/components/ui/switch";
import { haptic } from "@/lib/device";
import { useT } from "@/lib/i18n/client";
import { messageOf, RequestError } from "@/lib/playerClient";
import { musicSounding, setMusicHold } from "@/lib/musicHold";
import { roomApi } from "@/lib/roomClient";
import type { RoomCommand, RoomView } from "@/lib/roomTypes";
import { GuessPopup, GuessReveal } from "./RoomGuess";

type Fields = Pick<RoomCommand, "action"> & Partial<Pick<RoomCommand, "on" | "teamId" | "title" | "artist">>;

/** Buzzer commands go out on their own, so that a stop never waits behind another request of the page. */
function send(room: RoomView, fields: Fields) {
  return roomApi<RoomView>(room.id, { round: room.round, revision: room.revision, ...fields });
}

interface Common {
  room: RoomView;
  onView: (view: RoomView) => void;
  onError: (message: string) => void;
}

/** The host's switch for the stop buttons of the whole room. */
export function BuzzerSwitch({ room, onView, onError, disabled }: Common & { disabled: boolean }) {
  const tx = useT();
  if (room.status !== "playing" || !room.buzzer) return null;
  return (
    <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
      {tx("Stop gomb (tudom a dalt)")}
      <Switch checked={room.buzzer.on} disabled={disabled}
        onCheckedChange={on => void send(room, { action: "buzzer", on }).then(onView, e => onError(messageOf(e)))} />
    </label>
  );
}

/**
 * The stop buttons of a party room. Who may answer, in what order and for how long is the server's
 * word; this only shows it, sends the press, and keeps the music on this device quiet meanwhile.
 */
export default function RoomBuzzer({ room, connected, hears, onView, onError }: Common & { connected: boolean; hears: boolean }) {
  const tx = useT();
  const buzzer = room.buzzer;
  const open = !!buzzer?.on && room.status === "playing" && !room.solution;
  const [pending, setPending] = useState(false);

  // The server says how much is left; this device only counts down from when it heard that.
  const [heard, setHeard] = useState({ view: room, at: 0 });
  const now = useNow(open);
  useEffect(() => {
    const timer = setTimeout(() => setHeard({ view: room, at: Date.now() }), 0);
    return () => clearTimeout(timer);
  }, [room]);
  const passed = heard.view === room && heard.at ? Math.max(0, now - heard.at) : 0;

  const current = open ? buzzer.current : null;
  const left = current ? current.left - passed : 0;
  // Without news from the server the music comes back when the last known answer is over.
  const stopped = !!current && (left > 0 || buzzer!.queue.length > 0);

  useEffect(() => {
    setMusicHold(stopped);
    return () => setMusicHold(false);
  }, [stopped]);

  // A device that plays the song tells the server when it sounds: the cooldown only runs then.
  const reported = useRef<{ round: number; on: boolean } | null>(null);
  const latest = useRef(room);
  useEffect(() => { latest.current = room; });
  useEffect(() => {
    if (!open || !hears || !connected || stopped) return;
    let live = true, busy = false;
    const check = async () => {
      if (busy) return;
      const on = await musicSounding();
      if (!live || on === null || (reported.current?.round === room.round && reported.current.on === on)) return;
      busy = true;
      try {
        onView(await send(latest.current, { action: "sounding", on }));
        reported.current = { round: room.round, on };
      } catch {
        // The next check tries again.
      } finally { busy = false; }
    };
    const timer = setInterval(() => void check(), 700);
    return () => { live = false; clearInterval(timer); };
  }, [open, hears, connected, stopped, room.round, onView]);

  if (!buzzer?.on || room.status !== "playing") return null;

  const players = room.teams.map(({ id, name, color }) => ({ id, name, color }));
  if (room.solution) {
    if (room.mode === "phones") return <GuessReveal room={room} />;
    const names = buzzer.tried.flatMap(id => players.filter(player => player.id === id).map(player => player.name));
    return names.length ? <p data-testid="stop-tried" className="text-center text-sm font-bold wrap-anywhere">
      {tx("Megállították a zenét: {0}", { "0": names.join(", ") })}
    </p> : null;
  }

  async function act(fields: Fields) {
    setPending(true);
    try {
      onView(await send(room, fields));
      if (fields.action === "stop") haptic("tap");
    } catch (e) {
      if (fields.action === "stop") haptic("error");
      onError(e instanceof RequestError ? messageOf(e) : tx("A válasz nem érkezett meg. Kapcsolódás után ellenőrizd a lépést."));
    } finally { setPending(false); }
  }

  const running = buzzer.playing && !current ? passed : 0;
  return (<>
    {room.mode === "phones" && current && current.teamId === room.teamId && (
      <GuessPopup key={room.round} left={left} saved={buzzer.mine}
        onSave={guess => send(latest.current, { action: "stopGuess", ...guess }).then(onView)}
        onSend={async guess => {
          try {
            onView(await send(latest.current, { action: "stopGuess", on: true, ...guess }));
            return true;
          } catch (e) {
            onError(e instanceof RequestError ? messageOf(e) : tx("A válasz nem érkezett meg. Kapcsolódás után ellenőrizd a lépést."));
            return false;
          }
        }} />
    )}
    <StopPanel big players={players} buttons={players.filter(player => player.id === room.teamId)}
      disabled={!connected || pending}
      current={current && { id: current.teamId, left }}
      queue={buzzer.queue}
      waitFor={() => Math.max(0, buzzer.wait - running)}
      onStop={() => void act({ action: "stop" })}
      onDone={current && (room.host || current.teamId === room.teamId)
        ? id => void act({ action: "stopDone", teamId: id }) : undefined} />
  </>);
}
