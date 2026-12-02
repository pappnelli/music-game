import type { SoloSong } from "./soloGame";

export const duelScoring = { rule: "timeline-v1", correct: 1, incorrect: 0 } as const;

export interface DuelSnapshot {
  name: string;
  anchors: number[];
  scoring: typeof duelScoring;
  songs: (Pick<SoloSong, "id" | "title" | "artist" | "year" | "yearNote" | "audioSrc" | "spotifyId"> & { memory?: string })[];
}

export interface DuelResult {
  score: number;
  length: number;
  finishedAt: string;
}

export interface DuelTip {
  position: number;
  label: string;
  correct: boolean;
}

export interface DuelRound {
  song: Pick<DuelSnapshot["songs"][number], "title" | "artist" | "year" | "yearNote" | "memory">;
  mine: DuelTip;
  theirs?: DuelTip;
}

export interface DuelSummary {
  id: string;
  result: DuelResult | null;
  challenge?: { name: string; opponent: string; length: number; sent: boolean; played: number };
}

export interface DuelView extends DuelSummary {
  game?: {
    version: number;
    anchors: number[];
    scoring: typeof duelScoring;
    timeline: number[];
    rounds: DuelRound[];
    audio?: { src?: string; spotify?: string };
    opponentResult?: DuelResult;
  };
}
