import { spawnSync } from 'node:child_process';
import { beforeEach, expect, it } from 'vitest';
import { adminDb, clearFirestore, projectId } from './emulator.mjs';

/** Runs a maintenance script as its own process, against the emulator only. */
const run = (script, args = [], env = {}) =>
  spawnSync(process.execPath, [`scripts/${script}`, ...args], {
    encoding: 'utf8',
    env: {
      ...process.env,
      GOOGLE_APPLICATION_CREDENTIALS: '',
      VITE_FB_PROJECT_ID: projectId,
      ...env,
    },
  });

const addGame = async (id, day, isLocked = false) => {
  const game = adminDb.doc(`games/${id}`);
  await game.set({ id, name: `Session ${id}`, createdAt: new Date(`2026-01-0${day}`), isLocked });
  await game.collection('players').doc('p1').set({ id: 'p1', name: 'Ada' });
};

beforeEach(async () => {
  await clearFirestore();
  await addGame('old', 1);
  await addGame('locked', 3, true);
  await addGame('new', 2);
});

it('lists sessions newest first, with locked ones last', () => {
  const result = run('list-games.mjs', ['--json']);

  expect(result.stderr).toBe('');
  const listed = JSON.parse(result.stdout);
  expect(listed.map((game) => game.id)).toEqual(['new', 'old', 'locked']);
  expect(listed[0]).toMatchObject({
    createdAt: '2026-01-02T00:00:00.000Z',
    playerNames: ['Ada'],
    players: 1,
  });
});

it('locks and unlocks a session', async () => {
  const isLocked = async () => (await adminDb.doc('games/old').get()).data().isLocked;

  expect(run('lock-game.mjs', ['old']).status).toBe(0);
  expect(await isLocked()).toBe(true);
  expect(run('unlock-game.mjs', ['old']).status).toBe(0);
  expect(await isLocked()).toBe(false);
  expect(run('lock-game.mjs', ['missing']).status).toBe(1);
});

it('deletes sessions with their participants and skips locked and missing ones', async () => {
  const result = run('delete-games.mjs', ['old,locked', 'missing', '--yes']);

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Skipped missing');
  expect(result.stderr).toContain('Skipped locked');
  expect((await adminDb.doc('games/old').get()).exists).toBe(false);
  expect((await adminDb.doc('games/old/players/p1').get()).exists).toBe(false);
  expect((await adminDb.doc('games/locked/players/p1').get()).exists).toBe(true);
});

it('deletes nothing without a confirmation', async () => {
  const result = run('delete-games.mjs', ['old']);

  expect(result.stderr).toContain('re-run with --yes');
  expect((await adminDb.doc('games/old').get()).exists).toBe(true);
});

it('stops without a project ID', () => {
  const result = run('list-games.mjs', [], { VITE_FB_PROJECT_ID: '' });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('Missing VITE_FB_PROJECT_ID');
});

it('explains missing admin credentials', () => {
  const result = run('list-games.mjs', [], {
    FIRESTORE_EMULATOR_HOST: '',
    GOOGLE_APPLICATION_CREDENTIALS: '/nonexistent/key.json',
  });

  expect(result.status).toBe(1);
  expect(result.stderr).toContain('No usable admin credentials');
  expect(result.stderr).toContain('docs/setup-installation.md');
});
