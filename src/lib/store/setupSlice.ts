import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { genrePopularityRank, isHungarianGenre, isOtherGenre } from "@/lib/genreLabels";

export interface Team {
  id: string;
  name: string;
  color: string;
}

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
};

export const setupSlice = createSlice({
  name: "setup",
  initialState,
  reducers: {
    applyPreset(state, action: PayloadAction<import("../playerTypes").PartyPreset>) {
      Object.assign(state, action.payload, { privatePreset: true, usePresetFilters: true });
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
      }
    },
    removeTeam(state, action: PayloadAction<string>) {
      state.teams = state.teams.filter((t) => t.id !== action.payload);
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
  reorderTeams,
  setMusicMode,
  setFinalRoundRule,
  resetSetup,
} = setupSlice.actions;

export default setupSlice.reducer;
