import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { chamberComplete, completeLevel, levelUnlocked } from '../logic/progress.ts';
import { type SaveData, BACKUP_KEY, SAVE_KEY, SAVE_VERSION, newSave, openSave, parseSave, readSave } from './save.ts';

/**
 * Written by the build at commit 4981457 itself: its openSave/completeLevel/completeDaily/buyHint
 * played chamber 1 (level 5 with a hint), two echoes levels, two dailies, bought a hint and left two boards.
 */
const historicalV1 = readFileSync(new URL('./fixtures/save-v1-4981457.json', import.meta.url), 'utf8');

const memoryStore = () => {
  const map = new Map<string, string>();
  return { map, read: (k: string) => map.get(k) ?? null, write: (k: string, v: string) => void map.set(k, v) };
};

test('a save round-trips through the store', () => {
  const store = memoryStore();
  const save = openSave(store);
  const progress = completeLevel(save.get().progress, { chamber: 0, level: 0 }, 3).progress;
  save.set({ ...save.get(), progress, boards: { 'antechamber/1': { seals: [3], marks: [5], hinted: true, shadows: 2, charged: [] } }, onboarded: true });
  const again = openSave(store).get();
  assert.equal(again.progress.coins, progress.coins);
  assert.deepEqual(again.boards['antechamber/1'], { seals: [3], marks: [5], hinted: true, shadows: 2, charged: [] });
  assert.equal(again.onboarded, true);
});

test('unreadable or foreign data falls back to a fresh save', () => {
  assert.deepEqual(parseSave('{nope'), newSave());
  assert.deepEqual(parseSave(JSON.stringify({ v: 99 })), newSave());
  assert.deepEqual(parseSave(JSON.stringify([1, 2])), newSave());
  const boards = { ...newSave(), boards: { x: { seals: [999], marks: [], hinted: false, shadows: 0, charged: [] } } };
  assert.deepEqual(parseSave(JSON.stringify(boards)).boards, {});
});

test('one invalid field is replaced on its own; the rest of the save survives', () => {
  const good = parseSave(historicalV1);
  const tamper = (patch: (s: SaveData) => void) => {
    const s = structuredClone(good);
    patch(s);
    return readSave(JSON.stringify(s));
  };
  let r = tamper((s) => ((s.progress as { coins: unknown }).coins = -5));
  assert.equal(r.changed, true);
  assert.equal(r.data.progress.coins, 0);
  assert.deepEqual(r.data.progress.solved, good.progress.solved, 'solved levels are kept');
  assert.equal(r.data.progress.hints, good.progress.hints);
  r = tamper((s) => ((s.progress.solved as Record<string, unknown>)['echoes/1'] = 'gold'));
  assert.equal(r.data.progress.solved['echoes/1'], undefined, 'only the bad entry goes');
  assert.equal(r.data.progress.solved['antechamber/0'], 3);
  assert.equal(r.data.progress.coins, good.progress.coins);
  r = tamper((s) => ((s.progress.daily as { streak: unknown }).streak = 1.5));
  assert.deepEqual(r.data.progress.daily, { ...good.progress.daily, streak: 0 });
  r = tamper((s) => ((s.progress as { relics: unknown }).relics = ['amphora', 7]));
  assert.deepEqual(r.data.progress.relics, ['amphora']);
  r = tamper((s) => ((s.settings as { sound: unknown }).sound = 'loud'));
  assert.equal(r.data.settings.sound, true);
  assert.equal(r.data.settings.language, 'cs');
  assert.equal(r.data.progress.coins, good.progress.coins);
  r = tamper((s) => ((s as { progress: unknown }).progress = null));
  assert.deepEqual(r.data.progress, newSave().progress);
  assert.deepEqual(r.data.boards, good.boards, 'boards and settings survive a broken progress');
  assert.equal(r.data.onboarded, true);
  assert.equal(tamper(() => undefined).changed, false, 'a valid v2 save is kept as it is');
});

test('the original goes to the backup before a migration or recovery can overwrite it', () => {
  const store = memoryStore();
  store.map.set(SAVE_KEY, historicalV1);
  const save = openSave(store);
  assert.equal(store.map.get(BACKUP_KEY), historicalV1, 'migration keeps the v1 original');
  save.set(save.get());
  assert.equal(store.map.get(BACKUP_KEY), historicalV1);
  const broken = JSON.stringify({ ...save.get(), progress: { ...save.get().progress, coins: 'lots' } });
  store.map.set(SAVE_KEY, broken);
  assert.equal(openSave(store).get().progress.coins, 0);
  assert.equal(store.map.get(BACKUP_KEY), broken);
  for (const raw of ['{nope', JSON.stringify({ v: 3, progress: {} })]) {
    store.map.set(SAVE_KEY, raw);
    openSave(store).set(newSave());
    assert.equal(store.map.get(BACKUP_KEY), raw, 'unreadable and newer saves are kept too');
  }
});

test('a valid save writes no backup; a failing backup keeps the original untouched', () => {
  const store = memoryStore();
  const valid = JSON.stringify(parseSave(historicalV1));
  store.map.set(SAVE_KEY, valid);
  openSave(store);
  assert.equal(store.map.has(BACKUP_KEY), false);
  store.map.set(SAVE_KEY, historicalV1);
  const save = openSave({
    read: store.read,
    write(k: string, v: string) {
      if (k === BACKUP_KEY) throw new Error('QuotaExceeded');
      store.write(k, v);
    },
  });
  assert.equal(save.isPersistent(), false);
  save.set(newSave());
  assert.equal(store.map.get(SAVE_KEY), historicalV1);
});

test('blocked storage keeps the game running from memory', () => {
  const throwing = {
    read: () => {
      throw new Error('SecurityError');
    },
    write: () => {
      throw new Error('SecurityError');
    },
  };
  const save = openSave(throwing);
  assert.equal(save.isPersistent(), false);
  save.set({ ...save.get(), onboarded: true });
  assert.equal(save.get().onboarded, true);
  const full = memoryStore();
  const quota = openSave({ read: full.read, write: () => { throw new Error('QuotaExceeded'); } });
  quota.set(newSave());
  assert.equal(quota.isPersistent(), false);
  assert.equal(full.map.has(SAVE_KEY), false);
});

test('a historical v1 save (commit 4981457, solved as booleans) migrates instead of resetting', () => {
  const save = parseSave(historicalV1);
  assert.equal(save.v, SAVE_VERSION);
  assert.equal(save.progress.coins, 310);
  assert.equal(save.progress.hints, 5);
  assert.equal(save.progress.solved['antechamber/0'], 3, 'true = gold edition = 3 flames');
  assert.equal(save.progress.solved['antechamber/4'], 2, 'false = solved with a hint, which caps at 2 flames');
  assert.equal(save.progress.solved['echoes/1'], 2);
  assert.deepEqual(save.progress.relics, ['amphora']);
  assert.deepEqual(save.progress.daily, { last: '2026-12-17', streak: 2, best: 2, total: 2 });
  assert.ok(chamberComplete(save.progress, 0));
  assert.ok(levelUnlocked(save.progress, { chamber: 1, level: 2 }));
  assert.deepEqual(save.settings, { sound: false, music: true, language: 'cs', reducedMotion: true });
  assert.equal(save.onboarded, true);
  // Old boards get slips; their seals count as paid so taking them back costs no flame.
  assert.deepEqual(save.boards['echoes/2'], { seals: [3, 9], marks: [14], hinted: true, shadows: 0, charged: [3, 9] });
  assert.deepEqual(save.boards['daily/2026-12-17'], { seals: [1], marks: [], hinted: false, shadows: 0, charged: [1] });
});

test('a late v1 save (flames already numbers) keeps its flames and boards', () => {
  const lateV1 = { ...newSave(), v: 1, progress: { ...newSave().progress, coins: 40, solved: { 'antechamber/0': 1, 'antechamber/1': 0 } }, boards: { 'antechamber/2': { seals: [4, 5], marks: [], hinted: false, shadows: 1, charged: [5] } } };
  const save = parseSave(JSON.stringify(lateV1));
  assert.equal(save.v, SAVE_VERSION);
  assert.equal(save.progress.coins, 40);
  assert.deepEqual(save.progress.solved, { 'antechamber/0': 1, 'antechamber/1': 0 });
  assert.deepEqual(save.boards['antechamber/2'], { seals: [4, 5], marks: [], hinted: false, shadows: 1, charged: [5] });
});

test('migration is stable: the migrated save is written as v2 and reads back the same', () => {
  const store = memoryStore();
  store.map.set(SAVE_KEY, historicalV1);
  const first = openSave(store);
  first.set(first.get());
  assert.equal(JSON.parse(store.map.get(SAVE_KEY)!).v, SAVE_VERSION);
  assert.deepEqual(openSave(store).get(), first.get());
});
