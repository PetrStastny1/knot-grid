import { createGameplaySignal } from './signals.ts';
import { createLocalStorageStore } from './storage.ts';
import type { DeviceType, PlatformAdapter } from './types.ts';

export const CRAZYGAMES_SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
const SDK_TIME_LIMIT_MS = 5000;
/**
 * An ad that never reports adFinished/adError must not keep the game muted and locked. Without
 * adStarted the request is given up after AD_START_LIMIT_MS; a started ad after AD_PLAY_LIMIT_MS.
 * Either way the promise resolves "not finished" and the game takes its sound and controls back.
 * If that same request later reports a genuine adFinished (after its adStarted), the player did
 * watch the ad to the end: `onLateReward` runs once for it. A late adError is ignored.
 */
export const AD_START_LIMIT_MS = 15_000;
export const AD_PLAY_LIMIT_MS = 120_000;

interface AdCallbacks {
  adStarted(): void;
  adFinished(): void;
  adError(error: { code: string }): void;
}

/** The part of the CrazyGames SDK v3 the game uses. */
export interface CrazyGamesSdk {
  init(): Promise<unknown>;
  /** In `disabled` every other call throws. */
  readonly environment: 'local' | 'crazygames' | 'disabled';
  readonly game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    happytime(): void;
    readonly settings: { muteAudio: boolean };
    addSettingsChangeListener(listener: (settings: { muteAudio: boolean }) => void): void;
  };
  readonly ad: { requestAd(type: 'rewarded' | 'midgame', callbacks: AdCallbacks): void };
  readonly user: { readonly systemInfo: { locale?: string; device?: { type?: string } } };
}

declare global {
  interface Window {
    CrazyGames?: { SDK?: CrazyGamesSdk };
  }
}

export function loadCrazyGamesSdk(): Promise<CrazyGamesSdk> {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = CRAZYGAMES_SDK_URL;
    script.async = true;
    script.addEventListener('load', () => {
      const sdk = window.CrazyGames?.SDK;
      if (sdk) resolve(sdk);
      else reject(new Error('CrazyGames.SDK missing'));
    });
    script.addEventListener('error', () => reject(new Error('CrazyGames SDK blocked')));
    document.head.append(script);
  });
}

export type CrazyGamesLaunch = 'basic' | 'full';

export interface CrazyGamesAdapterOptions {
  launch: CrazyGamesLaunch;
  openStorage: () => Storage;
  loadSdk: () => Promise<CrazyGamesSdk>;
}

export function createCrazyGamesAdapter({ launch, openStorage, loadSdk }: CrazyGamesAdapterOptions): PlatformAdapter {
  let sdk: CrazyGamesSdk | null = null;
  let adRunning = false;
  let loading: 'pending' | 'started' | 'done' = 'done';
  let muted = false;
  const muteListeners: ((muted: boolean) => void)[] = [];
  const signal = createGameplaySignal((playing) => {
    if (playing) sdk?.game.gameplayStart();
    else sdk?.game.gameplayStop();
  });
  const idle = () => sdk !== null && !adRunning;

  function runAd(type: 'rewarded' | 'midgame', onStart: () => void, onLateReward?: () => void): Promise<boolean> {
    const connected = sdk;
    if (!connected || adRunning) return Promise.resolve(false);
    signal.stop();
    adRunning = true;
    return new Promise((resolve) => {
      let settled = false;
      let started = false;
      let rewarded = false;
      let timedOut = false;
      const giveUp = () => {
        timedOut = !settled;
        finish(false);
      };
      let limit = setTimeout(giveUp, AD_START_LIMIT_MS);
      const finish = (completed: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(limit);
        adRunning = false;
        resolve(completed);
      };
      try {
        connected.ad.requestAd(type, {
          adStarted: () => {
            started = true;
            // Too late: the game already took its sound and controls back.
            if (settled) return;
            clearTimeout(limit);
            limit = setTimeout(giveUp, AD_PLAY_LIMIT_MS);
            onStart();
          },
          adFinished: () => {
            // One reward per request, however often the SDK reports the finish.
            if (rewarded) return;
            if (!settled) {
              rewarded = true;
              return finish(true);
            }
            // The request timed out, but the ad really ran to the end: reward it late.
            // Not after adError or a throwing requestAd: those ended the request for good.
            if (!timedOut || !started) return;
            rewarded = true;
            onLateReward?.();
          },
          adError: () => finish(false),
        });
      } catch {
        // A throwing SDK must not leave the ad open: the game would never get gameplay back.
        finish(false);
      }
    });
  }

  return {
    name: 'crazygames',
    store: createLocalStorageStore(openStorage),
    async init() {
      const loaded = await Promise.race([
        loadSdk().then(
          async (s) => {
            await s.init();
            return s;
          },
          () => null,
        ),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), SDK_TIME_LIMIT_MS)),
      ]).catch(() => null);
      if (!loaded || loaded.environment === 'disabled') return;
      sdk = loaded;
      if (loading === 'pending') {
        sdk.game.loadingStart();
        loading = 'started';
      }
      muted = sdk.game.settings.muteAudio;
      sdk.game.addSettingsChangeListener(({ muteAudio }) => {
        if (muteAudio === muted) return;
        muted = muteAudio;
        muteListeners.forEach((l) => l(muted));
      });
    },
    loadingStarted() {
      if (sdk) {
        sdk.game.loadingStart();
        loading = 'started';
      } else loading = 'pending';
    },
    loadingFinished() {
      if (loading === 'started') sdk?.game.loadingStop();
      loading = 'done';
    },
    gameplayStart: () => idle() && signal.start(),
    gameplayStop: () => idle() && signal.stop(),
    happytime: () => idle() && sdk?.game.happytime(),
    locale: () => sdk?.user.systemInfo.locale ?? null,
    deviceType() {
      const type = sdk?.user.systemInfo.device?.type;
      return type === 'desktop' || type === 'tablet' || type === 'mobile' ? (type as DeviceType) : null;
    },
    rewardedAdsOffered: () => launch === 'full' && sdk !== null,
    rewardedAd: (onStart, onLateReward) => (launch === 'full' ? runAd('rewarded', onStart, onLateReward) : Promise.resolve(false)),
    midgameAd: async (onStart) => {
      if (launch === 'full') await runAd('midgame', onStart);
    },
    portalMuted: () => muted,
    onPortalMutedChange: (listener) => muteListeners.push(listener),
  };
}
