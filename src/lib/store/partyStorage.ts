import storage from "redux-persist/lib/storage";
import type { GameState } from "./gameSlice";
import { privateKey, RequestError, resumeProgress, saveProgress } from "../playerClient";

// Private game payloads live behind the launch ACL. The browser stores only the
// opaque launch ID on this device, so a game survives closing the tab or the browser. The public Redux envelope stays backwards compatible.
export const partyStorage = {
  async getItem(key: string) {
    const raw = await storage.getItem(key);
    const id = localStorage.getItem(privateKey("party"));
    if (!id) return raw;
    // A phone that just woke up may have no connection for a moment: try again before giving up.
    for (let attempt = 0; ; attempt++) {
      try {
        const game = await resumeProgress<GameState>(id);
        return JSON.stringify({ ...JSON.parse(raw || "{}"), game: JSON.stringify(game) });
      } catch (error) {
        if (error instanceof RequestError && [401, 404].includes(error.status)) {
          localStorage.removeItem(privateKey("party"));
          return raw;
        }
        if (attempt >= 2) return raw;
        await new Promise(resolve => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
  },
  async setItem(key: string, value: string) {
    const root = JSON.parse(value);
    const game: GameState = JSON.parse(root.game ?? "null");
    const setup = JSON.parse(root.setup ?? "null");
    const previous = JSON.parse(await storage.getItem(key) || "{}");
    if (setup?.privatePreset || (setup?.deck && !["catalog", "warmup"].includes(setup.deck))) {
      if (previous.setup) root.setup = previous.setup;
      else delete root.setup;
    }
    if (game?.launch) {
      localStorage.setItem(privateKey("party"), game.launch.id);
      if (previous.game) root.game = previous.game;
      else delete root.game;
      await storage.setItem(key, JSON.stringify(root));
      await saveProgress(game);
    } else {
      await storage.setItem(key, JSON.stringify(root));
    }
  },
  removeItem: (key: string) => storage.removeItem(key),
};
