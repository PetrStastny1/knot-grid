// Development and preview adapter. `?ads=1` simulates rewarded and midgame ads,
// `?ads=fail` simulates an ad that errors, `?locale=cs` and `?device=mobile` override detection.
import { createGameplaySignal } from './signals.ts';
import { createLocalStorageStore } from './storage.ts';
import type { DeviceType, PlatformAdapter } from './types.ts';

export interface LocalAdapterOptions {
  search: string;
  openStorage: () => Storage;
  /** Shows the simulated ad; resolves when it ends. */
  showFakeAd: (kind: 'rewarded' | 'midgame') => Promise<void>;
}

export function createLocalAdapter({ search, openStorage, showFakeAd }: LocalAdapterOptions): PlatformAdapter {
  const params = new URLSearchParams(search);
  const ads = params.get('ads');
  const device = params.get('device');
  const signal = createGameplaySignal(() => undefined);
  return {
    name: 'local',
    store: createLocalStorageStore(openStorage),
    init: async () => undefined,
    loadingStarted: () => undefined,
    loadingFinished: () => undefined,
    gameplayStart: signal.start,
    gameplayStop: signal.stop,
    happytime: () => undefined,
    locale: () => params.get('locale'),
    deviceType: () => (device === 'desktop' || device === 'tablet' || device === 'mobile' ? (device as DeviceType) : null),
    rewardedAdsOffered: () => ads === '1' || ads === 'fail',
    async rewardedAd(onStart) {
      signal.stop();
      if (ads !== '1') return false;
      onStart();
      await showFakeAd('rewarded');
      return true;
    },
    async midgameAd(onStart) {
      if (ads !== '1') return;
      signal.stop();
      onStart();
      await showFakeAd('midgame');
    },
    portalMuted: () => false,
    onPortalMutedChange: () => undefined,
  };
}
