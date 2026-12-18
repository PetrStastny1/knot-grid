import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completeLevel } from '../logic/progress.ts';
import { SAVE_KEY, newSave, openSave, parseSave } from './save.ts';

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

test('corrupt, foreign or tampered data falls back to a fresh save', () => {
  assert.deepEqual(parseSave('{nope'), newSave());
  assert.deepEqual(parseSave(JSON.stringify({ v: 99 })), newSave());
  const bad = { ...newSave(), progress: { ...newSave().progress, coins: -5 } };
  assert.deepEqual(parseSave(JSON.stringify(bad)), newSave());
  const boards = { ...newSave(), boards: { x: { seals: [999], marks: [], hinted: false, shadows: 0, charged: [] } } };
  assert.deepEqual(parseSave(JSON.stringify(boards)).boards, {});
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
