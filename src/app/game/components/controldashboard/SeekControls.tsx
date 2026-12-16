"use client";

import { useSpotifyProgress } from "@/components/SpotifyPlayerProvider";
import { SeekBar } from "@/components/game-fx/SeekBar";

/** The progress bar of the Spotify track of the round. Stays up after the reveal too. */
export default function SeekControls({ trackId }: { trackId: string }) {
  const { position, duration, seek } = useSpotifyProgress(trackId);
  return <SeekBar position={position} duration={duration} onSeek={ms => void seek(ms)} />;
}
