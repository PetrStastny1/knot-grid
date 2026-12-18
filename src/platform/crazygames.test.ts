import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AD_PLAY_LIMIT_MS, AD_START_LIMIT_MS, type CrazyGamesSdk, createCrazyGamesAdapter } from './crazygames.ts';

function fakeSdk(adOutcome: 'finish' | 'error' | 'throw' | 'silent' | 'startOnly' = 'finish') {
  const calls: string[] = [];
  let pending: Parameters<CrazyGamesSdk['ad']['requestAd']>[1] | null = null;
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
        pending = cb;
        if (adOutcome === 'silent') return;
        cb.adStarted();
        if (adOutcome === 'startOnly') return;
        if (adOutcome === 'finish') cb.adFinished();
        else cb.adError({ code: 'other' });
      },
    },
    user: { systemInfo: { locale: 'cs-CZ', device: { type: 'mobile' } } },
  };
  return { sdk, calls, mute: (m: boolean) => listener?.({ muteAudio: m }), late: () => pending };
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

test('an ad without a terminal callback gives control back after a bounded wait, without a reward', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const outcome of ['silent', 'startOnly'] as const) {
    const { sdk, calls, late } = fakeSdk(outcome);
    const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => sdk });
    const ready = cg.init();
    t.mock.timers.tick(0);
    await ready;
    let started = 0;
    let result: boolean | null = null;
    void cg.rewardedAd(() => started++).then((r) => (result = r));
    t.mock.timers.tick(AD_START_LIMIT_MS - 1);
    await Promise.resolve();
    assert.equal(result, null, `${outcome}: still waiting inside the limit`);
    t.mock.timers.tick(outcome === 'silent' ? 1 : AD_PLAY_LIMIT_MS - AD_START_LIMIT_MS + 1);
    await Promise.resolve();
    assert.equal(result, false, `${outcome}: gives up without a reward`);
    // A late SDK callback neither rewards nor mutes the game again.
    late()?.adStarted();
    late()?.adFinished();
    assert.equal(started, outcome === 'startOnly' ? 1 : 0);
    cg.gameplayStart();
    assert.equal(calls.at(-1), 'gameplayStart', `${outcome}: gameplay can start again`);
    assert.equal(cg.rewardedAdsOffered(), true);
  }
});

test('a started ad that finishes inside the limit still rewards', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { sdk, late } = fakeSdk('startOnly');
  const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => sdk });
  const ready = cg.init();
  t.mock.timers.tick(0);
  await ready;
  const result = cg.rewardedAd(() => undefined);
  t.mock.timers.tick(AD_PLAY_LIMIT_MS - 1);
  late()?.adFinished();
  assert.equal(await result, true);
});

test('an ad that outlives the play limit and then really finishes rewards late, exactly once', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { sdk, calls, late } = fakeSdk('startOnly');
  const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => sdk });
  const ready = cg.init();
  t.mock.timers.tick(0);
  await ready;
  let lateRewards = 0;
  let result: boolean | null = null;
  void cg.rewardedAd(() => undefined, () => lateRewards++).then((r) => (result = r));
  t.mock.timers.tick(AD_PLAY_LIMIT_MS);
  await Promise.resolve();
  assert.equal(result, false, 'the game gets its sound and controls back at the limit');
  cg.gameplayStart();
  assert.equal(calls.at(-1), 'gameplayStart');
  assert.equal(lateRewards, 0);
  const callbacks = late()!;
  callbacks.adError({ code: 'other' });
  assert.equal(lateRewards, 0, 'a late adError is no reward');
  callbacks.adFinished();
  callbacks.adFinished();
  assert.equal(lateRewards, 1, 'a genuine late adFinished rewards once');
  assert.equal(result, false, 'the settled result does not change');
});

test('no late reward without adStarted, and none on top of an in-time finish', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const silent = fakeSdk('silent');
  const cg = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => silent.sdk });
  const ready = cg.init();
  t.mock.timers.tick(0);
  await ready;
  let lateRewards = 0;
  const gaveUp = cg.rewardedAd(() => undefined, () => lateRewards++);
  t.mock.timers.tick(AD_START_LIMIT_MS);
  assert.equal(await gaveUp, false);
  silent.late()?.adFinished();
  assert.equal(lateRewards, 0, 'adFinished without adStarted is not a watched ad');

  const finish = fakeSdk('finish');
  const cg2 = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => finish.sdk });
  const ready2 = cg2.init();
  t.mock.timers.tick(0);
  await ready2;
  const done = cg2.rewardedAd(() => undefined, () => lateRewards++);
  assert.equal(await done, true);
  finish.late()?.adFinished();
  t.mock.timers.tick(AD_PLAY_LIMIT_MS);
  assert.equal(lateRewards, 0, 'an in-time finish is rewarded through the promise only');

  const failed = fakeSdk('error');
  const cg3 = createCrazyGamesAdapter({ launch: 'full', openStorage: noStorage, loadSdk: async () => failed.sdk });
  const ready3 = cg3.init();
  t.mock.timers.tick(0);
  await ready3;
  assert.equal(await cg3.rewardedAd(() => undefined, () => lateRewards++), false);
  failed.late()?.adFinished();
  assert.equal(lateRewards, 0, 'a finish after adError is not rewarded');
});
