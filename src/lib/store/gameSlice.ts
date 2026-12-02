import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { isCorrectPosition } from "../timelinePosition";
import { newId } from "../newId";
import { msg } from "@/lib/i18n/core";

export interface Song {
  id: string;
  title: string;
  artist: string;
  year: number;
  genres: string[];
  album?: string;
  spotifyId?: string;
  audioSrc?: string;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  cards: Song[];
  tokens: number;
  timeline: string[];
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
      /** Song drawn for the following round; undo puts it back on top of the deck. */
      drawnId?: string;
    };

export const UNDO_LIMIT = 20;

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
  launch?: import("../playerTypes").PrivateLaunch;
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
        selectedGenres?: string[];
        genres?: string[];
        yearStart?: number;
        yearEnd?: number;
        songsPerYear?: number | null;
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
      delete state.launch;
      forgetHistory(state);
      if (action.payload.catalog) state.catalog = action.payload.catalog;
      state.musicMode = musicMode;
      state.winCondition = winCondition;
      state.finalRoundRule = finalRoundRule;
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
            cards: [song],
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
      if (!team || team.tokens <= 0) return;

      const alreadyUsed = state.tokens.some((t) => t.teamId === teamId);
      if (alreadyUsed) return;

      const slotTaken = state.tokens.some((t) => t.position === position);
      if (slotTaken) return;

      if (!state.showSolution) rememberRound(state, msg("lopótoken lehelyezése"));
      team.tokens -= 1;
      state.tokens.push({ teamId, position });
    },

    moveToken(state, action: PayloadAction<{ teamId: string; newPosition: number }>) {
      const { teamId, newPosition } = action.payload;

      const slotTaken = state.tokens.some((t) => t.position === newPosition);
      if (slotTaken) return;

      const token = state.tokens.find((t) => t.teamId === teamId);
      if (!token) return;

      if (!state.showSolution) rememberRound(state, msg("lopótoken áthelyezése"));
      token.position = newPosition;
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
    },

    moveCard(state, action: PayloadAction<{ newPosition: number }>) {
      if (state.cardPosition === action.payload.newPosition) return;
      if (!state.showSolution) rememberRound(state, msg("kártya áthelyezése"));
      state.cardPosition = action.payload.newPosition;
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
            }
          : null;
      forgetHistory(state);
      if (state.showSolution && state.currentTeamId && state.roundsByTeam && state.hitsByTeam) {
        state.completedRounds = (state.completedRounds ?? 0) + 1;
        const team = state.currentTeamId;
        state.roundsByTeam[team] = (state.roundsByTeam[team] ?? 0) + 1;
        if (state.roundWinnerId === team) state.hitsByTeam[team] = (state.hitsByTeam[team] ?? 0) + 1;
      }
      const { tokenWinnerId } = action.payload || { tokenWinnerId: null };

      if (state.roundWinnerId && state.currentSong) {
        const winnerTeam = state.teams.find((t) => t.id === state.roundWinnerId);
        winnerTeam?.cards.push(state.currentSong);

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
      const hasAnyTeamReachedWinCondition = state.teams.some((team) => state.winCondition > 0 && team.cards.length >= state.winCondition);

      const currentIndex = state.teams.findIndex((t) => t.id === state.currentTeamId);
      const nextIndex = (currentIndex + 1) % state.teams.length;
      const isRoundOver = nextIndex === 0;

      const shouldFinishGame =
        hasAnyTeamReachedWinCondition && (state.finalRoundRule === "instant" || (state.finalRoundRule === "complete" && isRoundOver));

      if (shouldFinishGame) {
        const maxCards = Math.max(...state.teams.map((t) => t.cards.length));

        const winners = state.teams.filter((t) => t.cards.length === maxCards);

        state.winnerIds = winners.map((w) => w.id);
        state.status = "finished";
      }

      state.currentSong = null;
      state.showSolution = false;
      state.roundWinnerId = null;
      state.tokens = [];
      state.cardPosition = null;

      // const currentIndex = state.teams.findIndex((t) => t.id === state.currentTeamId);
      // const nextIndex = (currentIndex + 1) % state.teams.length;

      if (state.status === "playing") {
        state.currentTeamId = state.teams[nextIndex].id;
        drawRandomSong(state);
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
     * `songs` deck, the full `catalog`, and `usedSongs` history. Deliberately leaves
     * already-collected `team.cards` untouched -- those already decided a past round's outcome
     * and shouldn't retroactively change. */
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
      }>,
    ) => {
      const { selectedGenres, yearStart, yearEnd, songsPerYear, winCondition, finalRoundRule, musicMode } = action.payload;

      state.selectedGenres = selectedGenres;
      state.yearStart = yearStart;
      state.yearEnd = yearEnd;
      state.songsPerYear = songsPerYear;
      state.winCondition = winCondition;
      state.finalRoundRule = finalRoundRule;
      state.musicMode = musicMode;
      forgetHistory(state);

      const usedIds = new Set(state.usedSongs.map((s) => s.id));
      const availableSongs = state.catalog.filter(
        (song) => !usedIds.has(song.id) && songMatchesFilters(song, { selectedGenres, yearStart, yearEnd }),
      );

      // 6. Frissítjük a hátramaradt dallistát (songs / deck)
      state.songs = shuffleSongs(capSongsPerYear(availableSongs, songsPerYear));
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
  nextRound,
  drawNewCard,
  abortGame,
  clearAbortedStatus,
  loadSavedGame,
  resetGame,
  applyNewFilters,
  updateSongDetails,
} = gameSlice.actions;

export default gameSlice.reducer;
