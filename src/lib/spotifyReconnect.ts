/** Connecting the Spotify web player, in a form that always settles. */

type Connectable = { connect(): Promise<boolean>; disconnect(): void };

/**
 * Keeps track of the player's device. `reconnect` drops the connection, builds it again and resolves with the new
 * device id, or with null after `timeout`: the SDK's own `connect()` never settles when it was handed no token,
 * and one such attempt must not block every later song.
 */
export function createConnector(onDevice: (id: string | null) => void, timeout = 15_000) {
  let device: string | null = null;
  let running: Promise<string | null> | null = null;
  let arrived: ((id: string | null) => void) | null = null;
  const set = (id: string | null) => {
    device = id;
    onDevice(id);
    if (id) arrived?.(id);
  };
  return {
    device: () => device,
    set,
    reconnect(player: Connectable | null): Promise<string | null> {
      if (running || !player) return running ?? Promise.resolve(null);
      player.disconnect();
      set(null);
      running = new Promise<string | null>((resolve) => {
        const done = (id: string | null) => {
          clearTimeout(timer);
          arrived = running = null;
          resolve(id);
        };
        const timer = setTimeout(() => done(null), timeout);
        arrived = done;
        void Promise.resolve().then(() => player.connect()).then((ok) => { if (!ok) done(null); }, () => done(null));
      });
      return running;
    },
  };
}
