import { readSettings } from "./settings";

// Short sound effects synthesised with Web Audio, so there are no audio files to load or license.

export type SoundEffect = "success" | "error" | "win";

/** [frequency in Hz, start in seconds, length in seconds] */
type Note = [number, number, number];

export const soundEffects: Record<SoundEffect, { wave: OscillatorType; notes: Note[] }> = {
  success: { wave: "triangle", notes: [[659.25, 0, 0.12], [987.77, 0.1, 0.22]] },
  error: { wave: "sawtooth", notes: [[196, 0, 0.14], [146.83, 0.13, 0.24]] },
  win: { wave: "triangle", notes: [[523.25, 0, 0.14], [659.25, 0.12, 0.14], [783.99, 0.24, 0.14], [1046.5, 0.36, 0.45]] },
};

let context: AudioContext | null = null;

/** Plays an effect at the app volume. Call it from (or right after) a tap or key press. */
export function playSound(effect: SoundEffect) {
  const { soundEffects: enabled, volume } = readSettings();
  if (!enabled || volume === 0 || typeof window === "undefined" || typeof AudioContext === "undefined") return;
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") void context.resume();
    const { wave, notes } = soundEffects[effect];
    // Kept well below the music; the sawtooth is much louder to the ear than the triangle.
    const peak = (volume / 100) * (wave === "sawtooth" ? 0.08 : 0.2);
    for (const [frequency, start, length] of notes) {
      const from = context.currentTime + start;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = wave;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, from);
      gain.gain.exponentialRampToValueAtTime(peak, from + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, from + length);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(from);
      oscillator.stop(from + length);
    }
  } catch {
    // Audio is unavailable or blocked -- the game works the same without effects.
  }
}
