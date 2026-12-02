import { randomUUID } from "node:crypto";
import { and, eq, gt, isNotNull } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import type { Transaction } from "@/db";
import { decks, playerSessions, rooms, songs } from "@/db/schema";
import { createRoom, type RoomCommand, type RoomState, type RoomView } from "../roomTypes";
import { warmupDeck } from "../warmupDeck";
import gameReducer, { capSongsPerYear, drawNewCard, moveToken, nextRound, placeCard, placeToken,
  removeCard, removeToken, setShowSolution, shuffleSongs, songMatchesFilters, startGame, type Song } from "../store/gameSlice";
import { publicGenres } from "../genreLabels";
import { accessibleDeck, recordings } from "./deckAccess";
import { friendPair, friendsEnabled, isBlocked } from "./friends";
import { digest, playerSession, PlayerError } from "./playerRequest";
import { msg } from "@/lib/i18n/core";

type Room = typeof rooms.$inferSelect;
export const roomCookie = "mg_room";
export function conflict(message: string): never { throw new PlayerError(409, message); }
export function forbidden(): never { throw new PlayerError(403, msg("Ehhez a lépéshez nincs jogosultságod.")); }
function unavailable(): never { throw new PlayerError(404, msg("A szoba nem érhető el.")); }

export async function openRoom(tx: Transaction, request: NextRequest, input: z.infer<typeof createRoom>, credential: string) {
  const { rules } = input;
  let deck: string | null = null, version: number | null = null, sponsor: string | null = null;
  let session: string | null = null, invite: string | null = null;
  let deckName: string, catalog: Song[];
  const memories: Record<string, string> = {};
  if (rules.deck === "warmup") {
    catalog = warmupDeck;
    deckName = msg("Klasszikus mintalista");
  } else if (rules.deck === "catalog") {
    // Songs that only carry the "B" mark are not part of the public catalog.
    catalog = (await tx.select().from(songs)).map(s => ({ ...s, genres: publicGenres(s.genres), album: s.album ?? undefined, spotifyId: s.spotifyId ?? undefined }))
      .filter(s => s.genres.length);
    deckName = msg("Teljes katalógus");
  } else {
    if (process.env.ENABLE_PLAYER_PROFILES === "false") unavailable();
    deck = z.uuid().parse(rules.deck);
    const active = await playerSession(tx, request);
    sponsor = active?.player ?? null;
    session = active?.id ?? null;
    const access = await accessibleDeck(tx, request, deck, sponsor);
    version = access.deck.version;
    if (input.version !== version) conflict(msg("A lista megváltozott. Frissítsd a beállításokat."));
    if (access.viaInvite) invite = access.deck.invite;
    deckName = access.content.name;
    catalog = await recordings(tx, access.content.entries);
    for (const entry of access.content.entries) if (entry.memory) memories[entry.id] = entry.memory;
  }
  const filtered = catalog.filter(song => songMatchesFilters(song, { ...rules, selectedGenres: rules.genre }));
  const pendingSongs = capSongsPerYear(shuffleSongs(filtered), rules.songsPerYear);
  if (!rules.genre.length || pendingSongs.length < 4) conflict(msg("Legalább négy dal szükséges. Bővítsd a szűrőket vagy válassz másik listát."));
  const state: RoomState = { rules, deckName, version, capacity: Math.min(10, Math.floor(pendingSongs.length / 2)),
    members: [], round: 0, game: null, pendingSongs, memories };
  const [room] = await tx.insert(rooms).values({ host: digest(credential), deck, deckVersion: version, sponsor, session, invite, state })
    .returning({ id: rooms.id });
  return room;
}

export async function readRoom(tx: Transaction, request: NextRequest, id: string, write: boolean) {
  const query = tx.select().from(rooms).where(eq(rooms.id, z.uuid().parse(id)));
  const [room] = await (write ? query.for("update") : query);
  if (!room) unavailable();
  const credential = digest(request.cookies.get(roomCookie)?.value ?? "");
  const host = room.host === credential;
  const teamId = room.state.members.find(m => m.credential === credential)?.id ?? null;
  if (room.deck) {
    if (process.env.ENABLE_PLAYER_PROFILES === "false") unavailable();
    const [deck] = await tx.select().from(decks).where(eq(decks.id, room.deck)).for("share");
    if (!deck) unavailable();
    if (room.session) {
      if (host && (await playerSession(tx, request))?.id !== room.session) unavailable();
      const [session] = await tx.select({ player: playerSessions.userId }).from(playerSessions).where(and(
        eq(playerSessions.id, room.session), isNotNull(playerSessions.token), gt(playerSessions.expiresAt, new Date()))).for("share");
      if (!session || session.player !== room.sponsor) unavailable();
    }
    if (room.sponsor !== deck.owner) {
      const pair = room.sponsor && friendsEnabled() ? await friendPair(tx, room.sponsor, deck.owner) : undefined;
      if (isBlocked(pair) || (room.invite ? room.invite !== deck.invite : !(deck.friendsShared && pair?.accepted))) unavailable();
    }
  }
  return { room, host, teamId };
}
type Seat = Awaited<ReturnType<typeof readRoom>>;

function lobbyTeams(state: RoomState) {
  return state.members.map(({ id, name, color }) => ({
    id, name, color, cards: [], timeline: [], tokens: state.rules.startingTokens,
  }));
}

export function viewRoom({ room, host, teamId }: Seat): RoomView {
  const { state } = room;
  const game = state.game;
  const base = { id: room.id, revision: room.revision, round: state.round, host, teamId,
    currentTeamId: null, cardPosition: null, tokens: [], solution: null, roundWinnerId: null, winnerIds: [], capacity: state.capacity };
  if (!host && !teamId) {
    if (game) forbidden();
    return { ...base, status: "join", teams: lobbyTeams(state) };
  }
  const solution = game?.showSolution ? game.currentSong : null;
  return { ...base, status: !game ? "lobby" : game.status === "playing" ? "playing" : "finished",
    deckName: state.deckName, version: state.version, teams: game?.teams ?? lobbyTeams(state),
    currentTeamId: game?.currentTeamId ?? null, cardPosition: game?.cardPosition ?? null,
    tokens: game?.tokens ?? [], solution, roundWinnerId: game?.roundWinnerId ?? null, winnerIds: game?.winnerIds ?? [],
    memory: solution ? state.memories[solution.id] : undefined,
    playback: host && game?.status === "playing" && !solution ? { audioSrc: game.currentSong?.audioSrc, spotifyId: game.currentSong?.spotifyId } : undefined };
}

export function registerTeam(seat: Seat, details: { name: string; color: string }, credential: string) {
  const state = seat.room.state;
  if (seat.host || seat.teamId) forbidden();
  if (state.game || state.members.length >= state.capacity) conflict(msg("A szoba megtelt vagy a játék már elindult."));
  if (state.members.some(m => m.name.toLocaleLowerCase("hu") === details.name.toLocaleLowerCase("hu") || m.color === details.color))
    conflict(msg("Ez a név vagy szín már foglalt."));
  seat.teamId = randomUUID();
  state.members.push({ ...details, id: seat.teamId, credential: digest(credential) });
}

export function applyCommand({ room, host, teamId }: Seat, cmd: RoomCommand) {
  const { state } = room;
  const game = state.game;
  const teamAction = ["place", "steal", "withdraw"].includes(cmd.action);
  if (teamAction ? !teamId : !host) forbidden();
  if (cmd.round !== state.round || cmd.revision !== room.revision) conflict(msg("A szoba közben frissült. Ellenőrizd az idővonalat."));
  if (cmd.action === "start") {
    if (game || state.members.length < 2) conflict(msg("Legalább két csapat szükséges az induláshoz."));
    state.game = gameReducer(undefined, startGame({ ...state.rules, selectedGenres: state.rules.genre,
      songs: state.pendingSongs, teams: lobbyTeams(state) }));
    state.pendingSongs = [];
    state.round = 1;
    return;
  }
  if (game?.status !== "playing") conflict(msg("Nincs folyamatban lévő kör."));
  if (cmd.action === "next") {
    if (!game.showSolution || (cmd.tokenWinnerId && !game.teams.some(t => t.id === cmd.tokenWinnerId))) conflict(msg("Érvénytelen körlezárás."));
    state.game = gameReducer(game, nextRound({ tokenWinnerId: cmd.tokenWinnerId ?? null }));
    state.round++;
    return;
  }
  if (game.showSolution) conflict(msg("A kört már felfedték."));
  const ownToken = game.tokens.find(t => t.teamId === teamId);
  switch (cmd.action) {
    case "withdraw":
      if (teamId === game.currentTeamId && game.cardPosition !== null) state.game = gameReducer(game, removeCard());
      else if (teamId && ownToken) state.game = gameReducer(game, removeToken({ teamId }));
      else conflict(msg("Nincs visszavehető lépés."));
      break;
    case "place":
    case "steal": {
      if (!teamId || (teamId === game.currentTeamId) !== (cmd.action === "place")) forbidden();
      const active = game.teams.find(t => t.id === game.currentTeamId)!;
      const position = cmd.position;
      if (position === undefined || position > active.cards.length || position === game.cardPosition ||
          game.tokens.some(t => t.position === position)) conflict(msg("Ez a hely nem választható."));
      if (cmd.action === "place") state.game = gameReducer(game, placeCard({ position }));
      else if (ownToken) state.game = gameReducer(game, moveToken({ teamId, newPosition: position }));
      else {
        if (!game.teams.find(t => t.id === teamId)?.tokens) conflict(msg("Elfogytak a lopótokenek."));
        state.game = gameReducer(game, placeToken({ teamId, position }));
      }
      break;
    }
    case "reveal":
      if (game.cardPosition === null) conflict(msg("Az aktív csapat még nem helyezett."));
      state.game = gameReducer(game, setShowSolution(true));
      break;
    case "swap":
      state.game = gameReducer(game, drawNewCard());
      state.round++;
      break;
    case "reset":
      state.game = game.tokens.reduce((g, t) => gameReducer(g, removeToken({ teamId: t.teamId })), gameReducer(game, removeCard()));
      break;
  }
}

export async function saveRoom(tx: Transaction, room: Room) {
  room.revision++;
  await tx.update(rooms).set({ state: room.state, revision: room.revision }).where(eq(rooms.id, room.id));
}
