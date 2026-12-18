import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CrazyGamesSdk, createCrazyGamesAdapter } from './crazygames.ts';

function fakeSdk(adOutcome: 'finish' | 'error' | 'throw' = 'finish') {
  const calls: string[] = [];
  let listener: ((s: { muteAudio: boolean }) => void) | null = null;
  const sdk: CrazyGamesSdk = {
    init: async () => undefined,
    environment: 'crazygames',
    game: {
      loadingStart: () => calls.push('loadingStart'),
      loadingStop: () => calls.push('loadingStop'),
      gameplayStart: () => calls.push('gameplayStart'),
      gameplayStop: () => calls.push('gameplayStop'),
      happytime: () => calls.push('happytime'),
      settings: { muteAudio: false },
      addSettingsChangeListener: (l) => (listener = l),
    },
    ad: {
      requestAd(type, cb) {
        calls.push(`ad:${type}`);
        if (adOutcome === 'throw') throw new Error('sdk');
        cb.adStarted();
        if (adOutcome === 'finish') cb.adFinished();
        else cb.adError({ code: 'other' });
      },
    },
    user: { systemInfo: { locale: 'cs-CZ', device: { type: 'mobile' } } },
  };
  return { sdk, calls, mute: (m: boolean) => listener?.({ muteAudio: m }) };
}

const noStorage = () => {
  throw new Error('no storage in node');
};

test('loading, gameplay and happytime signals: no duplicates, nothing before the SDK is ready', async () => {
  const { sdk, calls } = fakeSdk();
  const cg = createCrazyGamesAdapter({ launch: 'basic', openStorage: noStorage, loadSdk: async () => sdk });
  cg.loadingStarted();
  cg.gameplayStart();
  assert.deepEqual(calls, [], 'nothing is sent before init');
  await cg.init();
  cg.loadingFinished();
  cg.gameplayStart();
  cg.gameplayStart();
  cg.gameplayStop();
  cg.gameplayStop();
  cg.happytime();
  assert.deepEqual(calls, ['loadingStart', 'loadingStop', 'gameplayStart', 'gameplayStop', 'happytime']);
  assert.equal(cg.locale(), 'cs-CZ');
  assert.equal(cg.deviceType(), 'mobile');
});

test('Basic Launch offers no rewarded ads and skips midgame ads', async () => {
  const { sdk, calls } = fakeSdk();
  const cg = createCrazyGamesAdapter({ launch: 'basic', openStorage: noStorage, loadSdk: async () => sdk });
  await cg.init();
  assert.equal(cg.rewardedAdsOffered(), false);
  assert.equal(await cg.rewardedAd(() => undefined), false);
  await cg.midgameAd(() => undefined);
  assert.ok(!calls.some((c) => c.startsWith('ad:')));
});

test('Full Launch: a rewarded ad rewards only when finished, stops gameplay first, survives SDK errors', async () => {
  for (const [outcome, expected] of [['finish', true], ['error', false], ['throw', false]] as const) {
    const { sdk, calls } = fakeSdk(outcome);
    const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => sdk });
    await cg.init();
    cg.gameplayStart();
    let started = false;
    assert.equal(await cg.rewardedAd(() => (started = true)), expected, outcome);
    assert.equal(started, outcome !== 'throw');
    assert.equal(calls.indexOf('gameplayStop') < calls.indexOf('ad:rewarded'), true, 'gameplay stops before the ad');
    cg.gameplayStart();
    assert.equal(calls.at(-1), 'gameplayStart', 'gameplay can start again after the ad');
  }
});

test('a blocked SDK leaves the game running without portal features', async () => {
  const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => Promise.reject(new Error('blocked')) });
  await cg.init();
  assert.equal(cg.rewardedAdsOffered(), false);
  assert.equal(cg.locale(), null);
  cg.gameplayStart();
});

test('portal mute is reported and changes are forwarded once', async () => {
  const { sdk, mute } = fakeSdk();
  const cg = createCrazyGamesAdapter({ launch: 'basic', openStorage: noStorage, loadSdk: async () => sdk });
  await cg.init();
  const seen: boolean[] = [];
  cg.onPortalMutedChange((m) => seen.push(m));
  mute(true);
  mute(true);
  mute(false);
  assert.deepEqual(seen, [true, false]);
  assert.equal(cg.portalMuted(), false);
});
