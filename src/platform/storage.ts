import type { KeyValueStore } from './types.ts';

const KEY_PREFIX = 'knot-grid:';

/** `openStorage` runs on every call because merely touching `window.localStorage` throws when site data is blocked. */
export function createLocalStorageStore(openStorage: () => Storage): KeyValueStore {
  return {
    read: (key) => openStorage().getItem(KEY_PREFIX + key),
    write: (key, value) => openStorage().setItem(KEY_PREFIX + key, value),
  };
}
