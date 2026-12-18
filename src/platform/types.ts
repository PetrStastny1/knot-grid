// Contract between the game and the portal adapters. SDK calls stay in src/platform.

export type PlatformName = 'local' | 'crazygames';
export type DeviceType = 'desktop' | 'tablet' | 'mobile';

/** Raw key-value persistence. Both methods may throw (blocked storage); src/game/storage falls back to memory. */
export interface KeyValueStore {
  read(key: string): string | null;
  write(key: string, value: string): void;
}

export interface PlatformAdapter {
  readonly name: PlatformName;
  readonly store: KeyValueStore;
  /** Loads the SDK. Resolves even when the SDK is blocked or slow (5 s limit); the game then runs without ads. */
  init(): Promise<void>;
  loadingStarted(): void;
  loadingFinished(): void;
  /** Repeated calls without gameplayStop in between send one signal. */
  gameplayStart(): void;
  /** Repeated calls without gameplayStart in between send one signal. */
  gameplayStop(): void;
  /** A real achievement (chamber opened, gold daily). */
  happytime(): void;
  /** Player language from the portal, e.g. "cs-CZ", or null. */
  locale(): string | null;
  /** Device type reported by the portal, or null when unknown. */
  deviceType(): DeviceType | null;
  /** Whether a rewarded video can be offered at all (false on Basic Launch and without an SDK). */
  rewardedAdsOffered(): boolean;
  /**
   * Plays a rewarded video. `onStart` runs when the ad actually starts (mute audio then).
   * Resolves true only when the video finished; gameplay stays stopped until the game restarts it.
   * When the adapter gave up waiting (resolved false) and the same video still reports a genuine
   * finish later, `onLateReward` runs exactly once; it never runs after a resolved true.
   */
  rewardedAd(onStart: () => void, onLateReward?: () => void): Promise<boolean>;
  /** A midgame break between chambers. Always resolves, also on adError. */
  midgameAd(onStart: () => void): Promise<void>;
  /** The portal asks for muted audio (CrazyGames settings.muteAudio). */
  portalMuted(): boolean;
  onPortalMutedChange(listener: (muted: boolean) => void): void;
}
