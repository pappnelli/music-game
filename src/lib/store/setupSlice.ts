import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { RankRule } from "./gameSlice";
import type { PopularityRange } from "../deckFilters";
import { genrePopularityRank, isHungarianGenre, isOtherGenre } from "@/lib/genreLabels";

export interface Team {
  id: string;
  name: string;
  color: string;
  icon?: string;
  members?: string[];
}

export interface SpotifyList { id: string; name: string }

export interface Song {
  id: string;
  year: number | string;
  title: string;
  artist: string;
  genres: string[];
  spotify_url?: string;
}

export interface SetupState {
  deck?: string;
  privatePreset?: boolean;
  usePresetFilters?: boolean;
  genre: string[];
  genres: string[];
  yearStart: number;
  yearEnd: number;
  minAvailableYear: number;
  maxAvailableYear: number;
  songsPerYear: number | null;
  startingTokens: number;
  winCondition: number;
  teams: Team[];
  musicMode: "qr" | "spotify";
  finalRoundRule: "instant" | "complete";
  tieBreak?: "values" | "battle";
  podium?: boolean;
  rank?: RankRule | null;
  songsPerArtist?: number | null;
  songsPerAlbum?: number | null;
  popularity?: PopularityRange | null;
  /** The player's Spotify playlists a party on the "spotify" list draws from. */
  spotifyLists?: SpotifyList[];
}

const initialState: SetupState = {
  genre: [],
  genres: [],
  yearStart: 1900,
  yearEnd: 2030,
  minAvailableYear: 1900,
  maxAvailableYear: 2030,
  songsPerYear: null,
  startingTokens: 3,
  winCondition: 10,
  teams: [],
  musicMode: "qr",
  finalRoundRule: "instant",
  tieBreak: "values",
};

export const setupSlice = createSlice({
  name: "setup",
  initialState,
  reducers: {
    applyPreset(state, action: PayloadAction<import("../playerTypes").PartyPreset>) {
      Object.assign(state, { podium: false, rank: null, songsPerArtist: null, songsPerAlbum: null, popularity: null }, action.payload, { privatePreset: true, usePresetFilters: true });
    },
    setDeck(state, action: PayloadAction<string>) {
      state.deck = action.payload;
      // Start the new deck with its full genre and year range.
      state.genre = [];
      state.usePresetFilters = false;
      state.genres = [];
      state.songsPerYear = null;
      if (state.deck === "warmup") state.musicMode = "qr";
    },
    initFiltersFromCatalog(state, action: PayloadAction<Song[]>) {
      const catalog = action.payload;

      // 1. Műfajok kinyerése vesszővel elválasztva (a chart_name mezőből). A magyar műfajok
      // (hun-pop, hun-rock, stb.) egyedi genre értékek, ugyanúgy szerepelnek itt, mint bármelyik
      // más -- a GenreSelector csoportosítja/rendezi őket külön, dedikált szekcióba a UI-ban.
      // Sorrend: fő műfajok népszerűség szerint (pop elöl), utána a magyar műfajok (ugyanabban a
      // népszerűségi sorrendben), a "B" adatminőségi jelölő pedig mindig a lista legvégén.
      const uniqueGenres = Array.from(new Set(catalog.flatMap((song) => song.genres))).sort((a, b) => {
        const bucket = (g: string) => (isOtherGenre(g) ? 2 : isHungarianGenre(g) ? 1 : 0);
        return bucket(a) - bucket(b) || genrePopularityRank(a) - genrePopularityRank(b);
      });

      // 2. Évszámok határainak kiszámítása
      const years = catalog.map((song) => Number(song.year)).filter(Boolean);
      const minYear = years.length > 0 ? Math.min(...years) : 1900;
      const maxYear = years.length > 0 ? Math.max(...years) : 2030;

      // 3. Állapot frissítése
      const firstLoad = state.genres.length === 0;
      const allGenresSelected = state.genres.every((genre) => state.genre.includes(genre));
      state.genre = !state.usePresetFilters && allGenresSelected ? uniqueGenres : state.genre.filter((genre) => uniqueGenres.includes(genre));
      if (!state.usePresetFilters && (firstLoad || state.yearStart === state.minAvailableYear)) state.yearStart = minYear;
      if (!state.usePresetFilters && (firstLoad || state.yearEnd === state.maxAvailableYear)) state.yearEnd = maxYear;
      state.genres = uniqueGenres;
      state.minAvailableYear = minYear;
      state.maxAvailableYear = maxYear;
    },
    setGenre(state, action: PayloadAction<string[]>) {
      state.genre = action.payload;
    },
    setYearStart(state, action: PayloadAction<number>) {
      state.yearStart = action.payload;
    },
    setYearEnd(state, action: PayloadAction<number>) {
      state.yearEnd = action.payload;
    },
    setSongsPerYear(state, action: PayloadAction<number | null>) {
      state.songsPerYear = action.payload;
    },
    setStartingTokens(state, action: PayloadAction<number>) {
      state.startingTokens = action.payload;
    },
    setWinCondition(state, action: PayloadAction<number>) {
      state.winCondition = action.payload;
    },
    addTeam(state, action: PayloadAction<Team>) {
      state.teams.push(action.payload);
    },
    editTeam(state, action: PayloadAction<Team>) {
      const team = state.teams.find((t) => t.id === action.payload.id);
      if (team) {
        team.name = action.payload.name;
        team.color = action.payload.color;
        team.members = action.payload.members;
      }
    },
    removeTeam(state, action: PayloadAction<string>) {
      state.teams = state.teams.filter((t) => t.id !== action.payload);
    },
    /** Takes a removal back: the team returns to the place it had. */
    restoreTeam(state, action: PayloadAction<{ team: Team; index: number }>) {
      const { team, index } = action.payload;
      if (!state.teams.some((t) => t.id === team.id)) state.teams.splice(index, 0, team);
    },
    reorderTeams(state, action: PayloadAction<Team[]>) {
      state.teams = action.payload;
    },
    setMusicMode(state, action: PayloadAction<"qr" | "spotify">) {
      state.musicMode = action.payload;
    },
    setFinalRoundRule(state, action: PayloadAction<"instant" | "complete">) {
      state.finalRoundRule = action.payload;
    },
    setTieBreak(state, action: PayloadAction<"values" | "battle">) {
      state.tieBreak = action.payload;
    },
    setPodium(state, action: PayloadAction<boolean>) {
      state.podium = action.payload;
    },
    setRank(state, action: PayloadAction<RankRule | null>) {
      state.rank = action.payload;
    },
    setSongsPerArtist(state, action: PayloadAction<number | null>) {
      state.songsPerArtist = action.payload;
    },
    setSongsPerAlbum(state, action: PayloadAction<number | null>) {
      state.songsPerAlbum = action.payload;
    },
    setPopularity(state, action: PayloadAction<PopularityRange | null>) {
      state.popularity = action.payload;
    },
    setSpotifyLists(state, action: PayloadAction<SpotifyList[]>) {
      state.spotifyLists = action.payload;
      // Different lists, different songs: start again from their full genre and year range.
      state.genre = [];
      state.genres = [];
      state.usePresetFilters = false;
    },
    resetSetup() {
      return initialState;
    },
  },
});

export const {
  applyPreset,
  setDeck,
  initFiltersFromCatalog,
  setGenre,
  setYearStart,
  setYearEnd,
  setSongsPerYear,
  setStartingTokens,
  setWinCondition,
  addTeam,
  editTeam,
  removeTeam,
  restoreTeam,
  reorderTeams,
  setMusicMode,
  setFinalRoundRule,
  setTieBreak,
  setPodium,
  setRank,
  setSongsPerArtist,
  setSongsPerAlbum,
  setPopularity,
  setSpotifyLists,
  resetSetup,
} = setupSlice.actions;

export default setupSlice.reducer;
