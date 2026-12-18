// Gameplay start/stop de-duplication shared by the adapters: the same event is never sent twice in a row.
export function createGameplaySignal(send: (playing: boolean) => void) {
  let playing: boolean | null = null;
  return {
    start() {
      if (playing === true) return;
      playing = true;
      send(true);
    },
    stop() {
      if (playing !== true) return;
      playing = false;
      send(false);
    },
  };
}
