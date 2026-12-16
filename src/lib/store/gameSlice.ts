import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { isCorrectPosition } from "../timelinePosition";
import { newId } from "../newId";
import { msg } from "@/lib/i18n/core";
import { battleTeams, placesOf } from "../standings";
import { capRepeats } from "../deckFilters";
import { activeMember, stopRecords, type RoundRecord } from "../partyStats";
import { closeBuzzer, endStop, markRight, newBuzzer, pressStop, writeGuess, type StopGuess, setPlaying, settle, type Buzzer } from "../buzzer";

export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
  genres: string[];
  album?: string;
  spotifyId?: string;
  audioSrc?: string;
  /** How well known the recording is; higher is better known. Absent where nobody measured it. */
  popularity?: number;
  /** On a team's card: how it was got. Absent means the team guessed it itself. */
  origin?: "start" | "stolen";
}

/** Picks the places `from`..`to` of each year's popularity list. `short` says what a list that ends before `to` gives: what it has, or nothing. */
export interface RankRule {
  /** "all": one fixed list of every genre, the genre choice only filters it afterwards. "year": the
   * list of the chosen genres only. "genre": one list per chosen genre. */
  by: "all" | "year" | "genre";
  from: number;
  to: number;
  short: "partial" | "skip";
}

export interface Team {
  id: string;
  name: string;
  color: string;
  /** The icon on the team's record and tokens (an id from `playerIcons`). */
  icon?: string;
  cards: Song[];
  tokens: number;
  timeline: string[];
  /** Who plays in the team, if it was entered. They take the team's turns one after the other. */
  members?: string[];
}

export interface TokenPlacement {
  teamId: string;
  position: number;
}

/** One undoable party step. Steal-token and guess placements store the round as it was before;
 * closing a round stores what `nextRound` is about to overwrite. */
export type UndoStep =
  | { kind: "round"; label: string; cardPosition: number | null; tokens: TokenPlacement[]; teamTokens: Record<string, number> }
  | {
      kind: "next"; label: string; currentTeamId: string; currentSong: Song; roundWinnerId: string | null;
      cardPosition: number | null; tokens: TokenPlacement[]; teamTokens: Record<string, number>;
      completedRounds?: number; roundsByTeam?: Record<string, number>; hitsByTeam?: Record<string, number>;
      reached?: Record<string, number>; lap?: number; loggedRounds?: number;
      /** Song drawn for the following round; undo puts it back on top of the deck. */
      drawnId?: string;
      buzzer?: GameState["buzzer"];
    };

export const UNDO_LIMIT = 20;

/** How equal card counts are settled at the end: by tokens and own hits, or by a play-off. */
export type TieBreak = "values" | "battle";

export interface GameState {
  /** Identifies this party in the host's profile history. Absent in older saves. */
  resultId?: string;
  /** Newest step last. Absent in saves made before undo existed. */
  history?: UndoStep[];
  deckIds?: string[];
  startingTokens?: number;
  completedRounds?: number;
  roundsByTeam?: Record<string, number>;
  hitsByTeam?: Record<string, number>;
  /** One entry per closed round, for the statistics. Absent in older saves. */
  roundLog?: RoundRecord[];
  /** The "stop, I know it" state of the song with this id; another song starts over. */
  buzzer?: Buzzer & { song: string };
  songsPerArtist?: number | null;
  songsPerAlbum?: number | null;
  launch?: import("../playerTypes").PrivateLaunch;
  /** Absent in older saves: equal card counts stay tied. */
  tieBreak?: TieBreak;
  /** The party goes on until the whole podium has collected the winning number of cards. */
  podium?: boolean;
  /** With `podium`: the teams that are done, and when they got there (smaller is earlier). */
  reached?: Record<string, number>;
  /** Times the turn has gone round the table. */
  lap?: number;
  rank?: RankRule | null;
  /** Play-off after the last round: how many years each guess missed by, per team. */
  battle?: { misses: Record<string, number[]>; skipped?: boolean };
  status: "idle" | "playing" | "finished" | "aborted";
  musicMode: "qr" | "spotify";
  winCondition: number;
  finalRoundRule: "instant" | "complete";
  genres: string[];
  selectedGenres: string[];
  yearStart: number;
  yearEnd: number;
  songsPerYear: number | null;

  catalog: Song[];
  songs: Song[];
  usedSongs: Song[];
  currentSong: Song | null;
  currentSongIndex: number;

  teams: Team[];
  currentTeamId: string | null;
  roundWinnerId: string | null;
  winnerIds: string[];

  tokens: TokenPlacement[];
  cardPosition: number | null;
  showSolution: boolean;
}

const initialState: GameState = {
  status: "idle",
  musicMode: "qr",
  winCondition: 0,
  finalRoundRule: "instant",
  genres: [],
  selectedGenres: [],
  yearStart: 1900,
  yearEnd: 2026,
  songsPerYear: null,

  catalog: [],
  songs: [],
  usedSongs: [],
  currentSong: null,
  currentSongIndex: 0,

  teams: [],
  currentTeamId: null,
  roundWinnerId: null,
  winnerIds: [],

  tokens: [],
  cardPosition: null,
  showSolution: false,
};

function drawRandomSong(state: GameState) {
  if (state.songs.length === 0) {
    state.status = "finished";
    return;
  }

  const song = state.songs.shift();

  if (song) {
    state.currentSong = song;
    state.usedSongs.push(song);
  }

  state.showSolution = false;
  state.roundWinnerId = null;
  state.cardPosition = null;
  state.tokens = [];
}

/** Scores the revealed round: whether the active team's own guess placement was correct, then
 * whether any other team's steal-token placement was. Shared by `setShowSolution` (first reveal)
 * and `updateSongDetails` (a year correction made after the reveal can flip who actually called
 * it right, so it needs the exact same scoring re-run against the corrected year). */
function computeRoundWinner(state: GameState) {
  state.roundWinnerId = null;

  const currentTeam = state.teams.find((t) => t.id === state.currentTeamId);
  if (!currentTeam) return;

  if (state.cardPosition != null) {
    if (isCorrectPosition(state.cardPosition, currentTeam.cards, state.currentSong)) {
      state.roundWinnerId = currentTeam.id;
      return;
    }
  }

  for (const team of state.teams) {
    if (team.id === currentTeam.id) continue;

    const token = state.tokens.find((t) => t.teamId === team.id);
    if (!token) continue;

    if (isCorrectPosition(token.position, currentTeam.cards, state.currentSong)) {
      state.roundWinnerId = team.id;
      return;
    }
  }
}

/** The first place: by cards alone, unless a tie-break or the podium order says more. */
function setWinners(state: GameState) {
  const places = placesOf(state);
  // A battle is played after this, between everyone level on cards.
  state.winnerIds = state.teams.filter((t) => places[t.id] === 1).map((t) => t.id);
}

function teamTokenCounts(state: GameState) {
  return Object.fromEntries(state.teams.map((team) => [team.id, team.tokens]));
}

function pushStep(state: GameState, step: UndoStep) {
  state.history = [...(state.history ?? []), step].slice(-UNDO_LIMIT);
}

/** Remembers the round's placements before a change, so the change can be undone. */
function rememberRound(state: GameState, label: string) {
  pushStep(state, {
    kind: "round", label, cardPosition: state.cardPosition,
    tokens: state.tokens.map((token) => ({ ...token })), teamTokens: teamTokenCounts(state),
  });
}

/** A point of no return (reveal, song swap, changed deck or rules): nothing before it can be undone. */
function forgetHistory(state: GameState) {
  delete state.history;
}

interface SongFilterCriteria {
  selectedGenres: string[];
  yearStart: number;
  yearEnd: number;
}

// Közös szűrő predikátum: Setup, GameSettingsDialog és az applyNewFilters reducer is ezt
// használja, hogy a szűrés mindenhol ugyanúgy viselkedjen. A magyar műfajok (hun-*) egyszerű,
// egyedi genre értékek -- ugyanúgy szerepelnek a selectedGenres tömbben, mint bármelyik másik.
export function songMatchesFilters(song: Song, criteria: SongFilterCriteria): boolean {
  const { selectedGenres, yearStart, yearEnd } = criteria;

  if (song.year < yearStart || song.year > yearEnd) return false;

  // Songs without a genre exist only on playlists (see publicGenres); they were picked one by one.
  return selectedGenres.length === 0 || song.genres.length === 0 || song.genres.some((g) => selectedGenres.includes(g));
}

export function capSongsPerYear(songs: Song[], songsPerYear: number | null): Song[] {
  if (!songsPerYear || songsPerYear <= 0) return songs;

  const countByYear: Record<number, number> = {};
  return songs.filter((song) => {
    const current = countByYear[song.year] ?? 0;
    if (current < songsPerYear) {
      countByYear[song.year] = current + 1;
      return true;
    }
    return false;
  });
}

function rankSongs(songs: Song[], selectedGenres: string[], rule: RankRule): Song[] {
  const lists = new Map<string, Song[]>();
  for (const song of songs) {
    const genres = rule.by !== "genre" ? [""] : song.genres.filter((g) => !selectedGenres.length || selectedGenres.includes(g));
    for (const genre of genres) {
      const key = `${song.year}|${genre}`;
      const list = lists.get(key);
      if (list) list.push(song);
      else lists.set(key, [song]);
    }
  }
  const picked = new Set<string>();
  for (const list of lists.values()) {
    if (rule.short === "skip" && list.length < rule.to) continue;
    // Recordings nobody measured stand at the very end.
    list.sort((a, b) => (b.popularity ?? -1) - (a.popularity ?? -1) || a.id.localeCompare(b.id));
    for (const song of list.slice(rule.from - 1, rule.to)) picked.add(song.id);
  }
  return songs.filter((song) => picked.has(song.id));
}

/** The one way a party's deck is cut from a list: filters, then either the popularity places or the
 * per-year cap. Keeps the order given, so shuffle first for a random cap. A list nobody measured
 * cannot be ranked and ignores the rank rule. */
export function selectSongs(
  songs: Song[],
  criteria: SongFilterCriteria & { songsPerYear: number | null; rank?: RankRule | null },
): Song[] {
  const { rank } = criteria;
  if (!rank || !songs.some((song) => song.popularity !== undefined)) {
    return capSongsPerYear(songs.filter((song) => songMatchesFilters(song, criteria)), criteria.songsPerYear);
  }
  // The fixed list has to be cut before the genres narrow it down.
  if (rank.by === "all") {
    const inYears = songs.filter((song) => songMatchesFilters(song, { ...criteria, selectedGenres: [] }));
    return rankSongs(inYears, [], rank).filter((song) => songMatchesFilters(song, criteria));
  }
  return rankSongs(songs.filter((song) => songMatchesFilters(song, criteria)), criteria.selectedGenres, rank);
}

export function shuffleSongs<T extends Song>(songs: T[]): T[] {
  const shuffled = [...songs];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export const gameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    startGame(
      state,
      action: PayloadAction<{
        songs: Song[];
        catalog?: Song[];
        teams: Team[];
        startingTokens: number;
        winCondition: number;
        musicMode: "qr" | "spotify";
        finalRoundRule: "instant" | "complete";
        tieBreak?: TieBreak;
        podium?: boolean;
        rank?: RankRule | null;
        selectedGenres?: string[];
        genres?: string[];
        yearStart?: number;
        yearEnd?: number;
        songsPerYear?: number | null;
        songsPerArtist?: number | null;
        songsPerAlbum?: number | null;
      }>,
    ) {
      const { songs, teams, startingTokens, winCondition, musicMode, finalRoundRule, selectedGenres, genres, yearStart, yearEnd, songsPerYear } =
        action.payload;

      state.status = "playing";
      state.resultId = newId();
      state.deckIds = songs.map(song => song.id);
      state.startingTokens = startingTokens;
      state.completedRounds = 0;
      state.roundsByTeam = {};
      state.hitsByTeam = {};
      state.roundLog = [];
      delete state.buzzer;
      state.songsPerArtist = action.payload.songsPerArtist ?? null;
      state.songsPerAlbum = action.payload.songsPerAlbum ?? null;
      delete state.launch;
      forgetHistory(state);
      if (action.payload.catalog) state.catalog = action.payload.catalog;
      state.musicMode = musicMode;
      state.winCondition = winCondition;
      state.finalRoundRule = finalRoundRule;
      if (action.payload.tieBreak) state.tieBreak = action.payload.tieBreak;
      else delete state.tieBreak;
      delete state.battle;
      if (action.payload.podium) state.podium = true;
      else delete state.podium;
      if (action.payload.rank) state.rank = action.payload.rank;
      else delete state.rank;
      delete state.reached;
      delete state.lap;
      if (selectedGenres) state.selectedGenres = selectedGenres;
      if (genres) state.genres = genres;
      if (yearStart !== undefined) state.yearStart = yearStart;
      if (yearEnd !== undefined) state.yearEnd = yearEnd;
      if (songsPerYear !== undefined) state.songsPerYear = songsPerYear;

      state.songs = [...songs];
      state.usedSongs = [];
      state.currentSong = null;

      state.teams = teams.map((t) => {
        const song = state.songs.shift();

        if (song) {
          state.usedSongs.push(song);

          return {
            ...t,
            cards: [{ ...song, origin: "start" }],
            tokens: startingTokens,
            timeline: [song.id],
          };
        }

        return {
          ...t,
          cards: [],
          tokens: startingTokens,
          timeline: [],
        };
      });

      state.currentTeamId = state.teams[0]?.id ?? null;
      state.roundWinnerId = null;
      state.winnerIds = [];
      state.tokens = [];
      state.cardPosition = null;
      state.showSolution = false;

      drawRandomSong(state);
    },
    updateActiveGameSettings(
      state,
      action: PayloadAction<{
        filteredSongs: Song[];
        winCondition: number;
      }>,
    ) {
      const { filteredSongs, winCondition } = action.payload;

      state.songs = filteredSongs.filter((song) => !state.usedSongs.some((used) => used.id === song.id));

      state.winCondition = winCondition;
      forgetHistory(state);
      // talan nem kell ujat huzni, az aktuális dal fut tovább zavartalanul
    },

    placeToken(state, action: PayloadAction<{ teamId: string; position: number }>) {
      const { teamId, position } = action.payload;

      if (teamId === state.currentTeamId) return;

      const team = state.teams.find((t) => t.id === teamId);
      if (!team || team.tokens <= 0 || state.reached?.[teamId] !== undefined) return;

      const alreadyUsed = state.tokens.some((t) => t.teamId === teamId);
      if (alreadyUsed) return;

      const slotTaken = state.tokens.some((t) => t.position === position);
      if (slotTaken) return;

      if (!state.showSolution) rememberRound(state, msg("lopótoken lehelyezése"));
      team.tokens -= 1;
      state.tokens.push({ teamId, position });
      if (state.showSolution) computeRoundWinner(state);
    },

    moveToken(state, action: PayloadAction<{ teamId: string; newPosition: number }>) {
      const { teamId, newPosition } = action.payload;

      const slotTaken = state.tokens.some((t) => t.position === newPosition);
      if (slotTaken) return;

      const token = state.tokens.find((t) => t.teamId === teamId);
      if (!token) return;

      if (!state.showSolution) rememberRound(state, msg("lopótoken áthelyezése"));
      token.position = newPosition;
      // A mis-tap put right after the reveal changes who called it.
      if (state.showSolution) computeRoundWinner(state);
    },

    removeToken(state, action: PayloadAction<{ teamId: string }>) {
      const { teamId } = action.payload;

      const idx = state.tokens.findIndex((t) => t.teamId === teamId);
      if (idx === -1) return;

      if (!state.showSolution) rememberRound(state, msg("lopótoken visszavétele"));
      const team = state.teams.find((t) => t.id === teamId);
      if (team) team.tokens += 1;

      state.tokens.splice(idx, 1);
    },

    placeCard(state, action: PayloadAction<{ position: number }>) {
      if (state.cardPosition === action.payload.position) return;
      if (!state.showSolution) rememberRound(state, msg("kártya lehelyezése"));
      state.cardPosition = action.payload.position;
      if (state.showSolution) computeRoundWinner(state);
    },

    moveCard(state, action: PayloadAction<{ newPosition: number }>) {
      if (state.cardPosition === action.payload.newPosition) return;
      if (!state.showSolution) rememberRound(state, msg("kártya áthelyezése"));
      state.cardPosition = action.payload.newPosition;
      if (state.showSolution) computeRoundWinner(state);
    },

    removeCard(state) {
      if (state.cardPosition === null) return;
      if (!state.showSolution) rememberRound(state, msg("kártya levétele"));
      state.cardPosition = null;
    },

    /** Takes back every guess of the unrevealed round (steal tokens are refunded) as one step. */
    clearGuesses(state) {
      if (state.showSolution || (state.cardPosition === null && state.tokens.length === 0)) return;
      rememberRound(state, msg("tippek törlése"));
      for (const token of state.tokens) {
        const team = state.teams.find((t) => t.id === token.teamId);
        if (team) team.tokens += 1;
      }
      state.tokens = [];
      state.cardPosition = null;
    },

    /** Takes back the latest step. A revealed solution can never be hidden again: revealing clears
     * the history, and nothing is undone while a solution is on screen. Undoing a closed round brings
     * that round back already revealed, so only its scoring and bonus token can be redone. */
    undo(state) {
      const step = state.history?.at(-1);
      if (!step || state.status !== "playing" || state.showSolution) return;

      if (step.kind === "next") {
        // The song drawn for the abandoned round goes back on top, so the next round replays it.
        const drawn = state.usedSongs.at(-1);
        if (!drawn || drawn.id !== step.drawnId) return forgetHistory(state);
        state.usedSongs.pop();
        state.songs.unshift(drawn);
        if (step.roundWinnerId) {
          const winner = state.teams.find((t) => t.id === step.roundWinnerId);
          if (winner?.cards.at(-1)?.id === step.currentSong.id) winner.cards.pop();
        }
        state.currentTeamId = step.currentTeamId;
        state.currentSong = step.currentSong;
        state.roundWinnerId = step.roundWinnerId;
        state.completedRounds = step.completedRounds;
        state.roundsByTeam = step.roundsByTeam;
        state.hitsByTeam = step.hitsByTeam;
        if (step.loggedRounds !== undefined) state.roundLog?.splice(step.loggedRounds);
        if (step.buzzer) state.buzzer = step.buzzer;
        if (step.reached) state.reached = step.reached;
        else delete state.reached;
        if (step.lap !== undefined) state.lap = step.lap;
        else delete state.lap;
        state.showSolution = true;
      }

      state.cardPosition = step.cardPosition;
      state.tokens = step.tokens;
      for (const team of state.teams) team.tokens = step.teamTokens[team.id] ?? team.tokens;
      state.history!.pop();
    },

    setShowSolution(state, action: PayloadAction<boolean>) {
      state.showSolution = action.payload;
      if (action.payload) forgetHistory(state);

      if (!action.payload) {
        state.roundWinnerId = null;
        return;
      }

      computeRoundWinner(state);
    },

    /** Corrects a revealed round before it is closed. A year re-judges the placements that are on the
     * board; `winnerId` is the table's own verdict (null: nobody gets the card). Cards, hits and the
     * podium are only handed out by `nextRound`, so nothing else has to be taken back. */
    correctRound(state, action: PayloadAction<{ year?: number; winnerId?: string | null }>) {
      const song = state.currentSong;
      if (state.status !== "playing" || !state.showSolution || !song) return;
      const { year, winnerId } = action.payload;
      if (year !== undefined) {
        if (!Number.isInteger(year)) return;
        song.year = year;
        for (const list of [state.catalog, state.songs, state.usedSongs]) {
          const copy = list.find((s) => s.id === song.id);
          if (copy) copy.year = year;
        }
        computeRoundWinner(state);
      }
      if (winnerId === null) state.roundWinnerId = null;
      else if (winnerId !== undefined && state.teams.some((t) => t.id === winnerId && state.reached?.[t.id] === undefined)) state.roundWinnerId = winnerId;
    },

    /** A stop-button event on the current song. The caller brings the time, so the reducer stays pure. */
    buzz(state, action: PayloadAction<{ now: number } & (
      | { do: "stop"; player: string; ms?: number }
      | { do: "done"; player: string }
      | { do: "guess"; player: string; guess: StopGuess }
      | { do: "tick" | "close" }
      | { do: "playing"; on: boolean }
      | { do: "right"; player: string; on: boolean }
    )>) {
      const song = state.currentSong;
      if (state.status !== "playing" || !song) return;
      const event = action.payload;
      if (state.showSolution !== (event.do === "right" || event.do === "close")) return;
      const { song: _of, ...before } = state.buzzer?.song === song.id ? state.buzzer : { ...newBuzzer(event.now), song: song.id };
      void _of;
      let next: Buzzer;
      switch (event.do) {
        case "stop": next = pressStop(event.ms ? { ...before, ms: event.ms } : { ...before, ms: undefined }, event.player, event.now).buzzer; break;
        case "guess": next = writeGuess(before, event.player, event.guess, event.now).buzzer; break;
        case "done": next = endStop(before, event.player, event.now); break;
        case "tick": next = settle(before, event.now); break;
        case "close": next = closeBuzzer(before, event.now); break;
        case "playing": next = setPlaying(before, event.on, event.now); break;
        case "right": next = markRight(before, event.player, event.on); break;
      }
      state.buzzer = { ...next, song: song.id };
    },

    nextRound(state, action: PayloadAction<{ tokenWinnerId: string | null } | undefined>) {
      // Only closing a revealed round can be undone; it comes back revealed.
      const closing: Extract<UndoStep, { kind: "next" }> | null =
        state.showSolution && state.currentSong && state.currentTeamId
          ? {
              kind: "next", label: msg("kör lezárása"), currentTeamId: state.currentTeamId, currentSong: { ...state.currentSong },
              roundWinnerId: state.roundWinnerId, cardPosition: state.cardPosition,
              tokens: state.tokens.map((token) => ({ ...token })), teamTokens: teamTokenCounts(state),
              completedRounds: state.completedRounds,
              roundsByTeam: state.roundsByTeam && { ...state.roundsByTeam },
              hitsByTeam: state.hitsByTeam && { ...state.hitsByTeam },
              reached: state.reached && { ...state.reached },
              lap: state.lap,
              loggedRounds: state.roundLog?.length,
              buzzer: state.buzzer?.song === state.currentSong.id ? state.buzzer : undefined,
            }
          : null;
      forgetHistory(state);
      if (state.showSolution && state.currentTeamId && state.roundsByTeam && state.hitsByTeam) {
        state.completedRounds = (state.completedRounds ?? 0) + 1;
        const team = state.currentTeamId;
        if (state.roundLog && state.currentSong) {
          const member = activeMember(state.teams.find((t) => t.id === team), state.roundsByTeam[team] ?? 0);
          const stops = state.buzzer?.song === state.currentSong.id ? stopRecords(state.buzzer) : [];
          state.roundLog.push({
            team, year: state.currentSong.year,
            ...(member ? { member } : {}),
            ...(stops.length ? { stops } : {}),
            ...(state.roundWinnerId ? { winner: state.roundWinnerId } : {}),
          });
        }
        state.roundsByTeam[team] = (state.roundsByTeam[team] ?? 0) + 1;
        if (state.roundWinnerId === team) state.hitsByTeam[team] = (state.hitsByTeam[team] ?? 0) + 1;
      }
      const { tokenWinnerId } = action.payload || { tokenWinnerId: null };

      if (state.roundWinnerId && state.currentSong) {
        const winnerTeam = state.teams.find((t) => t.id === state.roundWinnerId);
        winnerTeam?.cards.push(winnerTeam.id === state.currentTeamId ? state.currentSong : { ...state.currentSong, origin: "stolen" });

        // const cardCount = winnerTeam?.cards.length ?? 0;
        // if (state.winCondition && cardCount >= state.winCondition) {
        //   state.winnerId = winnerTeam?.id ?? null;
        //   state.status = "finished";
        // }
      }

      if (tokenWinnerId) {
        const team = state.teams.find((t) => t.id === tokenWinnerId);
        if (team) {
          team.tokens += 1;
        }
      }
      const hasReached = (team: Team) => state.winCondition > 0 && team.cards.length >= state.winCondition;
      if (state.podium) {
        // Teams that got there at once share the number: the same turn, or the same lap.
        const when = state.finalRoundRule === "instant" ? (state.completedRounds ?? 0) : (state.lap ?? 0);
        for (const team of state.teams) {
          if (hasReached(team) && state.reached?.[team.id] === undefined) (state.reached ??= {})[team.id] = when;
        }
      }

      // A team that is done gets no more turns.
      const currentIndex = state.teams.findIndex((t) => t.id === state.currentTeamId);
      let nextIndex = currentIndex;
      let isRoundOver = false;
      for (let step = 0; step < state.teams.length; step++) {
        nextIndex = (nextIndex + 1) % state.teams.length;
        if (nextIndex === 0) isRoundOver = true;
        if (state.reached?.[state.teams[nextIndex].id] === undefined) break;
      }
      if (isRoundOver && state.podium) state.lap = (state.lap ?? 0) + 1;

      // The last team's place needs no cards of its own: it is what is left.
      const enough = state.podium
        ? Object.keys(state.reached ?? {}).length >= Math.min(3, state.teams.length - 1)
        : state.teams.some(hasReached);
      const shouldFinishGame = enough && (state.finalRoundRule === "instant" || isRoundOver);

      if (shouldFinishGame) {
        state.status = "finished";
        setWinners(state);
      }

      state.currentSong = null;
      state.showSolution = false;
      state.roundWinnerId = null;
      state.tokens = [];
      state.cardPosition = null;

      if (state.status === "playing") {
        state.currentTeamId = state.teams[nextIndex].id;
        drawRandomSong(state);
        // The deck ran out with the podium half filled: those who got there still won.
        if ((state.status as GameState["status"]) === "finished" && state.reached) setWinners(state);
        // No step if the deck ran out (the party is over then) -- there is no game screen to undo on.
        if (closing && state.status === "playing") pushStep(state, { ...closing, drawnId: state.usedSongs.at(-1)?.id });
      }
    },

    drawNewCard(state) {
      // The song was already played to the table, so swapping it cannot be taken back.
      forgetHistory(state);
      for (const token of state.tokens) {
        const team = state.teams.find((t) => t.id === token.teamId);
        if (team) {
          team.tokens += 1;
        }
      }

      state.tokens = [];
      state.cardPosition = null;

      drawRandomSong(state);
    },

    /** Puts the next unplayed song on for the teams in the play-off. */
    drawBattleSong(state) {
      if (!battleTeams(state).length || state.currentSong) return;
      const song = state.songs.shift();
      if (!song) return;
      state.currentSong = song;
      state.usedSongs.push(song);
    },

    /** Scores one play-off song: every tied team's guessed year. */
    submitBattle(state, action: PayloadAction<{ guesses: Record<string, number> }>) {
      const tied = battleTeams(state);
      const song = state.currentSong;
      const { guesses } = action.payload;
      if (!song || !tied.length || !tied.every((t) => Number.isInteger(guesses[t.id]))) return;
      state.battle ??= { misses: {} };
      for (const team of tied) (state.battle.misses[team.id] ??= []).push(Math.abs(guesses[team.id] - song.year));
      state.currentSong = null;
      const places = placesOf(state);
      state.winnerIds = state.teams.filter((t) => places[t.id] === 1).map((t) => t.id);
    },

    /** Leaves the remaining ties as shared places. */
    skipBattle(state) {
      if (!battleTeams(state).length) return;
      state.battle ??= { misses: {} };
      state.battle.skipped = true;
      state.currentSong = null;
    },

    abortGame(state) {
      forgetHistory(state);
      state.status = "aborted";
      state.currentSong = null;
      state.tokens = [];
      state.cardPosition = null;
      state.showSolution = false;

      // return initialState;
    },

    clearAbortedStatus(state) {
      if (state.status === "aborted") {
        state.status = "idle";
      }
    },

    loadSavedGame(state, action: PayloadAction<GameState>) {
      // The loaded game brings its own history (none for older saves), never the previous game's.
      const rest = { ...state };
      delete rest.history;
      return { ...rest, ...action.payload };
    },

    resetGame(state) {
      return {
        ...initialState,
          catalog: state.launch ? [] : state.catalog,
      };
    },

    /** Patches a corrected song (from the in-game or backstage editor) into every place a stale
     * copy might still be cached -- the active round's `currentSong`, the remaining shuffled
     * `songs` deck, the full `catalog`, `usedSongs` history and the teams' timelines. Rounds that
     * are already closed keep their outcome. */
    updateSongDetails(state, action: PayloadAction<Song>) {
      const updated = action.payload;
      // Stored steps hold the old copy of the song, so a correction ends the undo history.
      forgetHistory(state);

      if (state.currentSong?.id === updated.id) {
        state.currentSong = updated;

        // A year correction can flip who actually called it right -- re-score the round the same
        // way `setShowSolution` does, but only once the solution's already revealed (before that,
        // there's nothing to have scored yet).
        if (state.showSolution) {
          computeRoundWinner(state);
        }
      }

      for (const list of [state.catalog, state.songs, state.usedSongs]) {
        const idx = list.findIndex((s) => s.id === updated.id);
        if (idx !== -1) list[idx] = updated;
      }
      for (const team of state.teams) {
        const idx = team.cards.findIndex((s) => s.id === updated.id);
        if (idx !== -1) team.cards[idx] = { ...updated, origin: team.cards[idx].origin };
      }
    },

    applyNewFilters: (
      state,
      action: PayloadAction<{
        selectedGenres: string[];
        yearStart: number;
        yearEnd: number;
        songsPerYear: number | null;
        winCondition: number;
        finalRoundRule: "instant" | "complete";
        musicMode: "qr" | "spotify";
        rank?: RankRule | null;
      }>,
    ) => {
      const { selectedGenres, yearStart, yearEnd, songsPerYear, winCondition, finalRoundRule, musicMode, rank } = action.payload;
      if (rank) state.rank = rank;
      else delete state.rank;

      state.selectedGenres = selectedGenres;
      state.yearStart = yearStart;
      state.yearEnd = yearEnd;
      state.songsPerYear = songsPerYear;
      state.winCondition = winCondition;
      state.finalRoundRule = finalRoundRule;
      state.musicMode = musicMode;
      forgetHistory(state);

      const usedIds = new Set(state.usedSongs.map((s) => s.id));
      const unused = (song: Song) => !usedIds.has(song.id);
      // Places are counted on the whole list, so songs already played are dropped afterwards.
      const selected = selectSongs(shuffleSongs(state.catalog), { selectedGenres, yearStart, yearEnd, songsPerYear: null, rank });
      // Songs already played stand in front, so they use up their artist's and album's share.
      const availableSongs = capRepeats([...state.usedSongs, ...selected.filter(unused)], state.songsPerArtist, state.songsPerAlbum).filter(unused);

      // 6. Frissítjük a hátramaradt dallistát (songs / deck)
      state.songs = rank ? availableSongs : capSongsPerYear(availableSongs, songsPerYear);
    },
  },
});

export const {
  startGame,
  updateActiveGameSettings,
  placeToken,
  moveToken,
  removeToken,
  placeCard,
  moveCard,
  removeCard,
  clearGuesses,
  undo,
  setShowSolution,
  correctRound,
  nextRound,
  buzz,
  drawNewCard,
  drawBattleSong,
  submitBattle,
  skipBattle,
  abortGame,
  clearAbortedStatus,
  loadSavedGame,
  resetGame,
  applyNewFilters,
  updateSongDetails,
} = gameSlice.actions;

export default gameSlice.reducer;
