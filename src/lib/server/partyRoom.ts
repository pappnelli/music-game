import { randomUUID } from "node:crypto";
import { battleTeams, placesOf } from "@/lib/standings";
import { and, eq, getTableColumns, gt, isNotNull, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import type { Transaction } from "@/db";
import { deckMembers, decks, playerSessions, players, rooms, songs } from "@/db/schema";
import { pickSongs } from "../deckFilters";
import { closeBuzzer, endStop, newBuzzer, pressStop, setPlaying, settle, STOP_MS, waitFor, writeGuess } from "../buzzer";
import { createRoom, settingsOf, type RoomCommand, type RoomInvitation, type RoomState, type RoomView } from "../roomTypes";
import { limit } from "./playerAuth";
import { pushToPlayer } from "./push";
import { warmupDeck } from "../warmupDeck";
import { freshRecordings } from "../gameResults";
import { withPopularity } from "../popularity";
import gameReducer, { correctRound, drawNewCard, moveToken, nextRound, placeCard, placeToken,
  removeCard, removeToken, setShowSolution, updateSongDetails, type GameState, drawBattleSong, skipBattle, submitBattle, shuffleSongs, startGame, type Song } from "../store/gameSlice";
import { publicGenres } from "../genreLabels";
import { accessibleDeck, recordings } from "./deckAccess";
import { friendPair, friendsEnabled, isBlocked, sendNotice, unavailableFriend } from "./friends";
import { digest, identity, playerSession, PlayerError, requirePlayer } from "./playerRequest";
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
    catalog = (await tx.select().from(songs)).map(s => withPopularity({ ...s, genres: publicGenres(s.genres), album: s.album ?? undefined, spotifyId: s.spotifyId ?? undefined }))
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
  const pendingSongs = pickSongs(shuffleSongs(catalog), { ...rules, selectedGenres: rules.genre });
  if (!rules.genre.length || pendingSongs.length < 4) conflict(msg("Legalább négy dal szükséges. Bővítsd a szűrőket vagy válassz másik listát."));
  const mode = input.mode ?? "display";
  const state: RoomState = { rules, deckName, version, capacity: Math.min(10, Math.floor(pendingSongs.length / 2)),
    mode, members: [], round: 0, game: null, pendingSongs, memories };
  // Without a shared screen the creator is also the first player: one credential holds both seats.
  if (mode === "phones" && input.player) state.members.push({ ...input.player, id: randomUUID(), credential: digest(credential), music: true });
  const [room] = await tx.insert(rooms).values({ host: digest(credential), deck, deckVersion: version, sponsor, session, invite, state })
    .returning({ id: rooms.id });
  return room;
}

// The state carries every song of the game, and each screen asks for the room about once a second.
// Downloading it every time used up the database's transfer allowance, so it is kept here and sent
// again only after the row has changed (Postgres gives each version of a row a new `xmin`).
const states = new Map<string, { stamp: string; state: RoomState }>();
const keptStates = 50;

async function loadRoom(tx: Transaction, id: string, write: boolean): Promise<Room | undefined> {
  const kept = states.get(id);
  const { state, ...columns } = getTableColumns(rooms);
  const query = tx.select({
    ...columns,
    stamp: sql<string>`${rooms}.xmin::text`,
    fresh: sql<RoomState | null>`case when ${rooms}.xmin::text = ${kept?.stamp ?? ""} then null else ${state} end`.mapWith(state),
  }).from(rooms).where(eq(rooms.id, id));
  const [row] = await (write ? query.for("update") : query);
  if (!row) {
    states.delete(id);
    return;
  }
  const { stamp, fresh, ...room } = row;
  const current = fresh ?? kept!.state;
  // Re-inserting keeps the rooms in use at the end; the longest unused one goes first.
  states.delete(id);
  states.set(id, { stamp, state: current });
  if (states.size > keptStates) states.delete(states.keys().next().value!);
  // A command changes the state in place, so it works on its own copy.
  return { ...room, state: write ? structuredClone(current) : current };
}

export async function readRoom(tx: Transaction, request: NextRequest, id: string, write: boolean) {
  const room = await loadRoom(tx, z.uuid().parse(id), write);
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
      const [member] = room.sponsor ? await tx.select({ role: deckMembers.role }).from(deckMembers)
        .where(and(eq(deckMembers.deck, deck.id), eq(deckMembers.player, room.sponsor))) : [];
      if (isBlocked(pair) || (!member && (room.invite ? room.invite !== deck.invite : !(deck.friendsShared && pair?.accepted)))) unavailable();
    }
  }
  return { room, host, teamId };
}
type Seat = Awaited<ReturnType<typeof readRoom>>;

function lobbyTeams(state: RoomState) {
  return state.members.map(({ id, name, color, icon }) => ({
    id, name, color, icon, cards: [], timeline: [], tokens: state.rules.startingTokens,
  }));
}

/** Everyone in the order they move in this round: the team on turn first, then round the table. */
function roundOrder(game: GameState) {
  const first = game.teams.findIndex(t => t.id === game.currentTeamId);
  return game.teams.map((_, i) => game.teams[(first + i) % game.teams.length]);
}

/** In strict order, whose move it is: the card first, then every team that can still put a token down or pass. */
function turnOf(state: RoomState): string | null {
  const { game } = state;
  if (!game || game.status !== "playing" || game.showSolution || settingsOf(state).order !== "strict") return null;
  for (const team of roundOrder(game)) {
    if (team.id === game.currentTeamId) {
      if (game.cardPosition === null && state.skipped !== state.round) return team.id;
    } else if (game.reached?.[team.id] === undefined && team.tokens > 0 && !state.passed?.includes(team.id)
      && !game.tokens.some(t => t.teamId === team.id)) return team.id;
  }
  return null;
}

/** The last team that put a token down or passed: in strict order only its token may still move. */
function lastToMove(state: RoomState): string | undefined {
  const game = state.game!;
  return roundOrder(game).filter(t => state.passed?.includes(t.id) || game.tokens.some(token => token.teamId === t.id)).at(-1)?.id;
}

function viewBattle({ room, host, teamId }: Seat): RoomView["battle"] {
  const { game, battle } = room.state;
  if (!game) return;
  const tied = battleTeams(game);
  if (!tied.length) return;
  const song = game.currentSong;
  const revealed = !!battle?.revealed;
  return { place: placesOf(game)[tied[0].id], teamIds: tied.map(t => t.id), songsLeft: game.songs.length > 0, open: !!song,
    guessed: Object.keys(battle?.guesses ?? {}), mine: teamId ? battle?.guesses[teamId] : undefined,
    solution: revealed && song ? song : undefined, guesses: revealed ? battle?.guesses : undefined,
    playback: song && !revealed && hears(room.state, host, teamId) ? { audioSrc: song.audioSrc, spotifyId: song.spotifyId } : undefined };
}

/** Whether the songs sound on this seat's device. */
function hears(state: RoomState, host: boolean, teamId: string | null) {
  return teamId ? !!state.members.find(m => m.id === teamId)?.music : host;
}

function viewBuzzer({ room, teamId }: Seat, now: number): RoomView["buzzer"] {
  const { state } = room;
  if (state.game?.status !== "playing") return;
  const stored = state.buzzer?.round === state.round ? state.buzzer : newBuzzer(now);
  const buzzer = state.game.showSolution ? stored : settle(stored, now);
  return { on: !state.buzzerOff, seq: state.buzzSeq ?? 0, ms: answerMs(state),
    current: buzzer.current && { teamId: buzzer.current.player, left: Math.max(0, buzzer.current.until - now) },
    queue: buzzer.queue, wait: teamId ? waitFor(buzzer, teamId) : 0, playing: buzzer.playing, tried: buzzer.tried,
    // Until the reveal a typed answer goes to nobody but its own team, or it could be copied.
    mine: teamId ? buzzer.guesses?.[teamId] : undefined,
    guesses: state.game.showSolution ? buzzer.guesses : undefined };
}

function answerMs(state: RoomState) {
  const { answers, answerSeconds } = settingsOf(state);
  return answers === "text" ? answerSeconds * 1000 : STOP_MS;
}

export function viewRoom(seat: Seat, now = Date.now()): RoomView {
  const { room, host, teamId } = seat;
  const { state } = room;
  const game = state.game;
  const base = { id: room.id, revision: room.revision, round: state.round, host, teamId, mode: state.mode ?? "display",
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
    places: game ? placesOf(game) : undefined,
    reached: game?.reached ? Object.keys(game.reached) : undefined,
    battle: viewBattle(seat),
    skipped: game?.status === "playing" && state.skipped === state.round,
    settings: settingsOf(state), turn: turnOf(state), passed: state.passed ?? [],
    code: game?.status === "playing" ? game.currentSong?.spotifyId : undefined,
    buzzer: viewBuzzer(seat, now),
    speakers: state.members.filter(m => m.music).map(m => m.id),
    stats: game?.status === "finished" ? { completedRounds: game.completedRounds, roundsByTeam: game.roundsByTeam,
      hitsByTeam: game.hitsByTeam, tieBreak: game.tieBreak, roundLog: game.roundLog, resultId: game.resultId,
      podium: !!game.reached } : undefined,
    memory: solution ? state.memories[solution.id] : undefined,
    // The song keeps playing after the reveal, so it stays the same until the next round.
    playback: game?.status === "playing" && game.currentSong && hears(state, host, teamId)
      ? { audioSrc: game.currentSong.audioSrc, spotifyId: game.currentSong.spotifyId } : undefined };
}

export function registerTeam(seat: Seat, details: { name: string; color: string; icon?: string }, credential: string) {
  const state = seat.room.state;
  if (seat.host || seat.teamId) forbidden();
  if (state.game || state.members.length >= state.capacity) conflict(msg("A szoba megtelt vagy a játék már elindult."));
  if (state.members.some(m => m.name.toLocaleLowerCase("hu") === details.name.toLocaleLowerCase("hu") || m.color === details.color))
    conflict(msg("Ez a név vagy szín már foglalt."));
  if (details.icon && state.members.some(m => m.icon === details.icon)) conflict(msg("Ez az ikon már foglalt."));
  seat.teamId = randomUUID();
  state.members.push({ ...details, id: seat.teamId, credential: digest(credential), music: state.mode === "phones" });
}

/** Puts a friend on the room's invitation list. Only someone seated in the room may invite, and only an accepted friend. */
export async function inviteFriend(tx: Transaction, request: NextRequest, seat: Seat, friend: string) {
  if (!friendsEnabled() || (!seat.host && !seat.teamId)) forbidden();
  const { state } = seat.room;
  if (state.game) conflict(msg("A szoba megtelt vagy a játék már elindult."));
  const player = requirePlayer(await identity(tx, request));
  const pair = friend === player ? undefined : await friendPair(tx, player, friend);
  if (!pair?.accepted || isBlocked(pair)) unavailableFriend();
  await limit("room-invite:" + player, 30);
  const [sender] = await tx.select({ name: players.name }).from(players).where(eq(players.id, player));
  state.invited = { ...state.invited, [friend]: { from: sender.name, at: Date.now() } };
  const [recipient] = await tx.select({ email: players.email, locale: players.locale, wanted: players.mailFriends })
    .from(players).where(and(eq(players.id, friend), eq(players.emailVerified, true)));
  return { id: seat.room.id, friend, sender: sender.name, recipient };
}

/** Tells the invited friend outside the app: a push, and an e-mail unless they switched those off. */
export async function sendRoomInvitation({ id, friend, sender, recipient }: Awaited<ReturnType<typeof inviteFriend>>) {
  if (recipient?.wanted) await sendNotice(recipient.email, recipient.locale, {
    subject: msg("Music Game · Meghívó egy buliszobába"),
    message: msg("{0} meghívott egy buliszobába. A linkkel csatlakozhatsz."),
    params: { "0": sender }, path: "/buliszoba/" + id, failure: "The room invitation e-mail failed.",
  });
  await pushToPlayer(friend);
}

/** Rooms the player is invited into that have not started yet. */
export async function roomInvitations(tx: Transaction, player: string): Promise<RoomInvitation[]> {
  if (!friendsEnabled()) return [];
  // Only the few values shown, not the whole state with its songs.
  const rows = await tx.select({
    id: rooms.id,
    from: sql<string>`${rooms.state} -> 'invited' -> ${player} ->> 'from'`,
    at: sql<number>`(${rooms.state} -> 'invited' -> ${player} ->> 'at')::float8`,
    deckName: sql<string>`${rooms.state} ->> 'deckName'`,
  }).from(rooms)
    .where(sql`${rooms.state} -> 'invited' ->> ${player} is not null and ${rooms.state} ->> 'game' is null`).limit(10);
  // A room that never started stops asking after a day.
  return rows.filter(({ at }) => at > Date.now() - 86400_000).map(({ id, from, deckName }) => ({ id, from, deckName }));
}

/** Stops and music reports arrive from several phones at once, so they neither need nor move the room's revision. */
/** Before a rematch: the finished game's songs as the catalog has them now, with its corrections. */
export async function refreshRoomSongs(tx: Transaction, state: RoomState) {
  const game = state.game;
  if (game?.status !== "finished") return;
  const own = [...game.usedSongs, ...game.songs];
  const now = await recordings(tx, own.map(({ id }) => ({ id })) as Parameters<typeof recordings>[1]);
  state.game = { ...game, usedSongs: freshRecordings(game.usedSongs, now), songs: freshRecordings(game.songs, now),
    catalog: freshRecordings(game.catalog, now) };
}

export function quietCommand(action: RoomCommand["action"]) {
  return ["buzzer", "stop", "stopDone", "stopGuess", "sounding"].includes(action);
}

function applyBuzzer(seat: Seat, cmd: RoomCommand, now: number) {
  const { host, teamId } = seat;
  const { state } = seat.room;
  const game = state.game;
  if (cmd.action === "buzzer") {
    if (!host || cmd.on === undefined) forbidden();
    state.buzzerOff = !cmd.on;
    if (!cmd.on && state.buzzer) state.buzzer = { ...state.buzzer, ...closeBuzzer(state.buzzer, now) };
    return;
  }
  const open = game?.status === "playing" && !game.showSolution && cmd.round === state.round;
  const stored = { ...(state.buzzer?.round === state.round ? state.buzzer : { ...newBuzzer(now), round: state.round, sounding: {} }),
    ms: answerMs(state) };
  if (cmd.action === "sounding") {
    if ((!host && !teamId) || cmd.on === undefined) forbidden();
    // A report that comes too late for its round is simply of no use.
    if (!open || !hears(state, host, teamId)) return;
    const sounding = { ...stored.sounding, [teamId ?? "host"]: cmd.on };
    state.buzzer = { ...stored, ...setPlaying(stored, Object.values(sounding).some(Boolean), now), sounding };
    return;
  }
  if (cmd.action === "stopGuess") {
    if (!teamId || settingsOf(state).answers !== "text") forbidden();
    const guess = { title: cmd.title?.trim() ?? "", artist: cmd.artist?.trim() ?? "" };
    const written = open ? writeGuess(stored, teamId, guess, now) : null;
    if (!written?.accepted) {
      // What was saved while typing stays; only a press on the send button is told that it was late.
      if (cmd.on) conflict(msg("Lejárt a válaszidő, a tipp már nem küldhető."));
      return;
    }
    state.buzzer = { ...stored, ...(cmd.on ? endStop(written.buzzer, teamId, now) : written.buzzer) };
    return;
  }
  if (!open) conflict(msg("Ebben a körben már nem lehet megállítani a zenét."));
  if (cmd.action === "stop") {
    if (!teamId) forbidden();
    if (state.buzzerOff) conflict(msg("A stop gomb ki van kapcsolva ebben a szobában."));
    const { buzzer, refused } = pressStop(stored, teamId, now);
    if (refused === "cooldown") conflict(msg("Még nem állíthatjátok meg újra a zenét."));
    state.buzzer = { ...stored, ...buzzer };
    return;
  }
  // "stopDone": the one answering, or the host for them.
  const player = host ? cmd.teamId ?? teamId : teamId;
  if (!player || (!host && cmd.teamId !== undefined && cmd.teamId !== teamId)) forbidden();
  state.buzzer = { ...stored, ...endStop(stored, player, now) };
}

/** Deals a new game to the seated teams, from the given songs. */
function deal(state: RoomState, songs: Song[]) {
  state.game = gameReducer(undefined, startGame({ ...state.rules, selectedGenres: state.rules.genre,
    songs, teams: lobbyTeams(state) }));
  state.pendingSongs = [];
  state.round++;
  delete state.skipped;
  delete state.passed;
  delete state.buzzer;
  delete state.battle;
}

/** What may still change after the reveal and before the round is closed: who placed where, the verdict, the song's details. */
function applyCorrection(state: RoomState, cmd: RoomCommand) {
  const game = state.game;
  const song = game?.currentSong;
  if (game?.status !== "playing" || !game.showSolution || !song) conflict(msg("Javítani csak a felfedett körben lehet."));
  if (cmd.action === "songFix") {
    const title = cmd.title?.trim(), artist = cmd.artist?.trim();
    if (!title || !artist || cmd.year === undefined) conflict(msg("Ellenőrizd a megadott adatokat."));
    let next = gameReducer(game, updateSongDetails({ ...song, title, artist, year: cmd.year }));
    // A fixed spelling must not undo a verdict that was set by hand.
    if (cmd.year === song.year) next = gameReducer(next, correctRound({ winnerId: game.roundWinnerId }));
    state.game = next;
  } else if (cmd.action === "correct") {
    if (cmd.winnerId && !game.teams.some(t => t.id === cmd.winnerId && game.reached?.[t.id] === undefined)) conflict(msg("Ez a csapat nem kaphatja a kártyát."));
    if (cmd.year === undefined && cmd.winnerId === undefined) conflict(msg("Ellenőrizd a megadott adatokat."));
    state.game = gameReducer(game, correctRound({ year: cmd.year, winnerId: cmd.winnerId }));
  } else {
    const team = game.teams.find(t => t.id === cmd.teamId);
    if (!team) conflict(msg("Ez a hely nem választható."));
    const active = team.id === game.currentTeamId;
    const own = game.tokens.find(t => t.teamId === team.id);
    const { position } = cmd;
    let next = game;
    if (position === undefined) next = gameReducer(game, active ? removeCard() : removeToken({ teamId: team.id }));
    else {
      const cards = game.teams.find(t => t.id === game.currentTeamId)!.cards.length;
      if (position > cards || (!active && game.cardPosition === position) || game.tokens.some(t => t.position === position && t.teamId !== team.id))
        conflict(msg("Ez a hely nem választható."));
      if (active) next = gameReducer(game, placeCard({ position }));
      else if (own) next = gameReducer(game, moveToken({ teamId: team.id, newPosition: position }));
      else {
        if (!team.tokens || game.reached?.[team.id] !== undefined) conflict(msg("Elfogytak a lopótokenek."));
        next = gameReducer(game, placeToken({ teamId: team.id, position }));
      }
    }
    // The places changed, so the round is judged again.
    state.game = gameReducer(next, correctRound({ year: song.year }));
  }
}

/** `admin`: the request comes from a signed-in administrator, who may fix a song from any seat. */
export function applyCommand(seat: Seat, cmd: RoomCommand, now = Date.now(), admin = false) {
  const { room, host } = seat;
  const { state } = room;
  const game = state.game;
  if (cmd.action === "music") {
    const member = state.members.find(m => m.id === seat.teamId);
    if (!member || cmd.on === undefined) forbidden();
    // A setting of this phone: it does not depend on the round or on what the others just did.
    member.music = cmd.on;
    return;
  }
  if (quietCommand(cmd.action)) {
    applyBuzzer(seat, cmd, now);
    state.buzzSeq = (state.buzzSeq ?? 0) + 1;
    return;
  }
  const move = ["place", "steal", "withdraw"].includes(cmd.action);
  // A shared display may move for any team; a phone only ever moves for its own.
  const display = host && !seat.teamId;
  if (cmd.teamId !== undefined && cmd.action !== "fix" && (!move || !display || !game?.teams.some(t => t.id === cmd.teamId))) forbidden();
  const teamId = display ? cmd.teamId ?? null : seat.teamId;
  // Whoever is on turn may pass; otherwise skipping is the host's call.
  const ownSkip = cmd.action === "skip" && !!teamId && teamId === (turnOf(state) ?? game?.currentTeamId);
  if (cmd.action === "songFix" ? !admin || (!host && !teamId) : move || cmd.action === "battleGuess" ? !teamId : !host && !ownSkip) forbidden();
  // The tied teams guess at the same moment, so only the song has to match, not the revision.
  const stale = cmd.action !== "battleGuess" && cmd.revision !== room.revision;
  if (cmd.round !== state.round || stale) conflict(msg("A szoba közben frissült. Ellenőrizd az idővonalat."));
  if (cmd.action === "settings") {
    if (game) conflict(msg("Ezt csak a játék indítása előtt lehet beállítani."));
    const { order, answers, answerSeconds } = cmd;
    state.settings = { ...state.settings, ...(order && { order }), ...(answers && { answers }), ...(answerSeconds && { answerSeconds }) };
    return;
  }
  if (cmd.action === "start") {
    if (game || state.members.length < 2) conflict(msg("Legalább két csapat szükséges az induláshoz."));
    return deal(state, state.pendingSongs);
  }
  if (cmd.action === "rematch") {
    if (game?.status !== "finished" || battleTeams(game).length) conflict(msg("Visszavágót csak a befejezett játék után lehet indítani."));
    // Played and unplayed songs together are the deck the game was dealt from.
    const songs = new Map([...game.usedSongs, ...game.songs].map(song => [song.id, song]));
    state.rematches = (state.rematches ?? 0) + 1;
    return deal(state, shuffleSongs([...songs.values()].filter(song => !game.deckIds || game.deckIds.includes(song.id))));
  }
  if (cmd.action.startsWith("battle")) return applyBattle(state, teamId, cmd);
  if (["correct", "fix", "songFix"].includes(cmd.action)) return applyCorrection(state, cmd);
  if (game?.status !== "playing") conflict(msg("Nincs folyamatban lévő kör."));
  if (cmd.action === "next") {
    if (!game.showSolution || (cmd.tokenWinnerId && !game.teams.some(t => t.id === cmd.tokenWinnerId))) conflict(msg("Érvénytelen körlezárás."));
    // The room runs the buzzer itself; the closed round takes its stops from there for the statistics.
    const closing = state.buzzer?.round === state.round && game.currentSong
      ? { ...game, buzzer: { ...state.buzzer, song: game.currentSong.id } } : game;
    state.game = gameReducer(closing, nextRound({ tokenWinnerId: cmd.tokenWinnerId ?? null }));
    state.round++;
    delete state.skipped;
    delete state.passed;
    return;
  }
  if (game.showSolution) conflict(msg("A kört már felfedték."));
  const ownToken = game.tokens.find(t => t.teamId === teamId);
  const skipped = state.skipped === state.round;
  const active = teamId === game.currentTeamId;
  // Once somebody has tried to steal, the guess they reacted to stays where it is.
  const locked = !skipped && game.cardPosition !== null && (game.tokens.length > 0 || !!state.passed?.length);
  const strict = settingsOf(state).order === "strict";
  const turn = turnOf(state);
  switch (cmd.action) {
    case "withdraw":
      if (active && game.cardPosition !== null) {
        if (locked) conflict(msg("Már érkezett lopótoken, a tipp nem mozdítható."));
        state.game = gameReducer(game, removeCard());
      }
      else if (teamId && ownToken) {
        if (strict && lastToMove(state) !== teamId) conflict(msg("Utánatok már lépett valaki, a token nem mozdítható."));
        state.game = gameReducer(game, removeToken({ teamId }));
      }
      else conflict(msg("Nincs visszavehető lépés."));
      break;
    case "place":
    case "steal": {
      if (!teamId || active !== (cmd.action === "place")) forbidden();
      if (game.reached?.[teamId] !== undefined) conflict(msg("Már célba értetek, nem lophattok."));
      if (cmd.action === "place" && locked) conflict(msg("Már érkezett lopótoken, a tipp nem mozdítható."));
      if (cmd.action === "steal" && !skipped && game.cardPosition === null) conflict(msg("Előbb a soron lévő csapat tippel."));
      if (strict && cmd.action === "place" && skipped) conflict(msg("Ezt a kört már átadtátok."));
      if (strict && cmd.action === "steal") {
        if (ownToken && lastToMove(state) !== teamId) conflict(msg("Utánatok már lépett valaki, a token nem mozdítható."));
        if (!ownToken && turn !== teamId) conflict(msg("Most nem ti következtek."));
      }
      const guessed = game.teams.find(t => t.id === game.currentTeamId)!;
      const position = cmd.position;
      if (position === undefined || position > guessed.cards.length || position === game.cardPosition ||
          game.tokens.some(t => t.position === position)) conflict(msg("Ez a hely nem választható."));
      if (cmd.action === "place") state.game = gameReducer(game, placeCard({ position }));
      else if (ownToken) state.game = gameReducer(game, moveToken({ teamId, newPosition: position }));
      else {
        if (!game.teams.find(t => t.id === teamId)?.tokens) conflict(msg("Elfogytak a lopótokenek."));
        state.game = gameReducer(game, placeToken({ teamId, position }));
      }
      break;
    }
    case "skip":
      if (!skipped && game.cardPosition === null) state.skipped = state.round;
      else if (turn) state.passed = [...state.passed ?? [], turn];
      else conflict(msg("Ezt a kört már nem lehet átugrani."));
      break;
    case "reveal":
      if (game.cardPosition === null && !skipped) conflict(msg("Az aktív csapat még nem helyezett."));
      state.game = gameReducer(game, setShowSolution(true));
      if (state.buzzer?.round === state.round) state.buzzer = { ...state.buzzer, ...closeBuzzer(state.buzzer, now) };
      break;
    case "swap":
      state.game = gameReducer(game, drawNewCard());
      state.round++;
      delete state.skipped;
      delete state.passed;
      break;
    case "reset":
      state.game = game.tokens.reduce((g, t) => gameReducer(g, removeToken({ teamId: t.teamId })), gameReducer(game, removeCard()));
      delete state.skipped;
      delete state.passed;
      break;
  }
}

function applyBattle(state: RoomState, teamId: string | null, cmd: RoomCommand) {
  const game = state.game;
  const tied = game ? battleTeams(game) : [];
  if (!game || !tied.length) conflict(msg("Nincs folyamatban lévő zenecsata."));
  const { battle } = state;
  switch (cmd.action) {
    case "battleStart":
      if (game.currentSong || !game.songs.length) conflict(msg("Most nem indítható új dal."));
      state.game = gameReducer(game, drawBattleSong());
      state.battle = { guesses: {}, revealed: false };
      state.round++;
      break;
    case "battleGuess":
      if (!teamId || !tied.some(t => t.id === teamId)) forbidden();
      if (!battle || battle.revealed || cmd.year === undefined) conflict(msg("Most nem lehet tippelni."));
      battle.guesses[teamId] = cmd.year;
      break;
    case "battleReveal":
      if (!battle || !tied.every(t => t.id in battle.guesses)) conflict(msg("Még nem tippelt minden csapat."));
      battle.revealed = true;
      break;
    case "battleNext":
      if (!battle?.revealed) conflict(msg("A megfejtés még nincs felfedve."));
      state.game = gameReducer(game, submitBattle({ guesses: battle.guesses }));
      delete state.battle;
      state.round++;
      break;
    case "battleSkip":
      state.game = gameReducer(game, skipBattle());
      delete state.battle;
      state.round++;
      break;
  }
}

export async function saveRoom(tx: Transaction, room: Room, quiet = false) {
  if (!quiet) room.revision++;
  await tx.update(rooms).set({ state: room.state, revision: room.revision }).where(eq(rooms.id, room.id));
}
