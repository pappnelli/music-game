import { mkdirSync, writeFileSync } from "node:fs";

// Monophonic arrangements from public-domain scores. No third-party recordings.
const excerpts = {
  elise: [76, 75, 76, 75, 76, 71, 74, 72, 69, 57, 60, 64, 69, 71, 52, 56, 64, 71, 72],
  entertainer: [62, 63, 64, 72, 64, 72, 64, 72, 72, 72, 74, 75, 76, 72, 74, 76],
  joy: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 64, 62, 62, 64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60],
  mozart: [67, 62, 67, 62, 67, 62, 67, 71, 74, 72, 69, 72, 69, 72, 69, 66, 69, 62],
  lullaby: [64, 64, 67, 64, 64, 67, 64, 67, 72, 71, 69, 69, 67, 62, 64, 65, 62, 62, 64, 65],
};

const output = new URL("../public/warmup/", import.meta.url);
mkdirSync(output, { recursive: true });
const rate = 16000;

for (const [name, melody] of Object.entries(excerpts)) {
  const duration = name === "joy" ? 0.28 : 0.22;
  const frame = Math.round(rate * duration);
  const samples = frame * melody.length;
  const wav = Buffer.alloc(44 + samples * 2);
  wav.write("RIFF");
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24);
  wav.writeUInt32LE(rate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(samples * 2, 40);

  melody.forEach((note, index) => {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    for (let sample = 0; sample < frame; sample++) {
      const time = sample / rate;
      const angle = 2 * Math.PI * frequency * time;
      const envelope = Math.min(1, time / 0.009, (duration - time) / 0.03) * Math.exp(-4 * time);
      const value = Math.sin(angle) + 0.25 * Math.sin(2 * angle) + 0.1 * Math.sin(3 * angle);
      wav.writeInt16LE(Math.round(value * envelope * 13000), 44 + (index * frame + sample) * 2);
    }
  });
  writeFileSync(new URL(`${name}.wav`, output), wav);
}
