import { initializeApp } from 'firebase/app';
import {
  collection,
  collectionGroup,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  onSnapshot,
  setDoc,
  setLogLevel,
  updateDoc,
} from 'firebase/firestore';
import { getCards } from '../../src/components/Players/CardPicker/CardConfigs';
import * as repository from '../../src/repository/firebase';
import * as games from '../../src/service/games';
import * as players from '../../src/service/players';
import { GameType } from '../../src/types/game';
import { Status } from '../../src/types/status';
import { adminDb, clearFirestore, emulator, projectId } from './emulator.mjs';

// The app has no emulator switch, so its own Firestore instance is connected here.
vi.mock('firebase/firestore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('firebase/firestore')>();
  const { emulator } = await import('./emulator.mjs');
  return {
    ...actual,
    initializeFirestore: (...args: Parameters<typeof actual.initializeFirestore>) => {
      const db = actual.initializeFirestore(...args);
      actual.connectFirestoreEmulator(db, emulator.host, emulator.port);
      return db;
    },
  };
});

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (key: string) => storage.get(key) ?? null,
  setItem: (key: string, value: string) => storage.set(key, value),
});

/** A visitor who uses the SDK directly instead of the app. */
const visitor = getFirestore(initializeApp({ projectId, apiKey: 'demo' }, 'visitor'));
connectFirestoreEmulator(visitor, emulator.host, emulator.port);
setLogLevel('silent');

const expectDenied = (request: Promise<unknown>) =>
  expect(request).rejects.toMatchObject({ code: 'permission-denied' });

const createGame = () =>
  games.addNewGame({
    name: 'Sprint 42',
    createdBy: 'Ada',
    gameType: GameType.Fibonacci,
    cards: getCards(GameType.Fibonacci),
    isAllowMembersToManageSession: true,
    createdAt: new Date(),
  });

const readGame = async (id: string) => (await adminDb.doc(`games/${id}`).get()).data();
const readPlayers = async (id: string) =>
  (await adminDb.collection(`games/${id}/players`).get()).docs.map((player) => player.data());

beforeEach(async () => {
  storage.clear();
  await clearFirestore();
});

describe('the app keeps working under the rules', () => {
  it('creates a session and lets a second participant join', async () => {
    const gameId = await createGame();
    const game = await games.getGame(gameId);
    storage.clear();

    players.addPlayerToGame(game!, 'Grace');

    await vi.waitFor(async () => expect(await readPlayers(gameId)).toHaveLength(2));
    expect(await players.isCurrentPlayerInGame(gameId)).toBe(true);
  });

  it('delivers the session and its participants to live listeners', async () => {
    const gameId = await createGame();

    const name = await new Promise((resolve, reject) => {
      const stop = onSnapshot(
        games.streamGame(gameId),
        (snapshot) => {
          resolve(snapshot.data()?.name);
          queueMicrotask(() => stop());
        },
        reject,
      );
    });
    const count = await new Promise((resolve, reject) => {
      const stop = onSnapshot(
        games.streamPlayers(gameId),
        (snapshot) => {
          resolve(snapshot.size);
          queueMicrotask(() => stop());
        },
        reject,
      );
    });

    expect(name).toBe('Sprint 42');
    expect(count).toBe(1);
  });

  it('plays a round with timer, vote, rename, heartbeat, reveal, and restart', async () => {
    const gameId = await createGame();
    const playerId = players.getCurrentPlayerId(gameId)!;

    await games.startTimer(gameId, 60);
    await games.stopTimer(gameId);
    await players.updatePlayerValue(gameId, playerId, 5, '☕', Status.Started);
    await players.updatePlayerName(gameId, playerId, 'Ada L.');
    // The service swallows errors, so the repository function is called directly.
    await repository.updatePlayerPresenceInStore(gameId, playerId);
    await games.finishGame(gameId);

    expect(await readGame(gameId)).toMatchObject({ gameStatus: Status.Finished });
    expect(await readPlayers(gameId)).toMatchObject([{ name: 'Ada L.', value: 5 }]);

    await games.resetGame(gameId);

    expect(await readGame(gameId)).toMatchObject({ gameStatus: Status.Started });
    expect(await readPlayers(gameId)).toMatchObject([{ status: Status.NotStarted, value: -3 }]);
  });

  it('removes a participant and deletes a session with its participants', async () => {
    const gameId = await createGame();
    await adminDb.doc(`games/${gameId}/players/p2`).set({ id: 'p2', name: 'Grace' });

    await players.removePlayer(gameId, 'p2');
    expect(await readPlayers(gameId)).toHaveLength(1);

    await games.removeGame(gameId);
    expect(await readGame(gameId)).toBeUndefined();
    expect(await readPlayers(gameId)).toHaveLength(0);
  });

  it('clears the local entry of a session that no longer exists', async () => {
    const gameId = await createGame();
    await adminDb.recursiveDelete(adminDb.doc(`games/${gameId}`));

    await games.removeGame(gameId);

    expect(players.getCurrentPlayerId(gameId)).toBeUndefined();
  });

  it('handles sessions from older versions with extra or missing fields', async () => {
    await adminDb.doc('games/legacy').set({ id: 'legacy', average: 3, gameStatus: Status.Started });
    await adminDb.doc('games/legacy/players/p1').set({ id: 'p1', name: 'Ada', status: 'Finished' });

    await players.updatePlayerValue('legacy', 'p1', 8, '☕', Status.Started);
    await games.finishGame('legacy');
    await games.resetGame('legacy');
    await games.removeGame('legacy');

    expect(await readGame('legacy')).toBeUndefined();
  });

  it('keeps a locked session playable', async () => {
    const gameId = await createGame();
    await adminDb.doc(`games/${gameId}`).update({ isLocked: true });

    await games.finishGame(gameId);

    expect(await readGame(gameId)).toMatchObject({ gameStatus: Status.Finished, isLocked: true });
  });
});

describe('the rules reject', () => {
  let gameId: string;
  beforeEach(async () => {
    gameId = await createGame();
  });

  it('listing all sessions or all participants', async () => {
    await expectDenied(getDocs(collection(visitor, 'games')));
    await expectDenied(getDocs(collectionGroup(visitor, 'players')));
  });

  it('deleting or unlocking a locked session', async () => {
    await adminDb.doc(`games/${gameId}`).update({ isLocked: true });

    await expectDenied(deleteDoc(doc(visitor, 'games', gameId)));
    await expectDenied(updateDoc(doc(visitor, 'games', gameId), { isLocked: false }));
  });

  it('changing fields the app never changes', async () => {
    const playerId = players.getCurrentPlayerId(gameId)!;

    await expectDenied(updateDoc(doc(visitor, 'games', gameId), { createdById: 'someone' }));
    await expectDenied(updateDoc(doc(visitor, 'games', gameId), { isLocked: true }));
    await expectDenied(
      updateDoc(doc(visitor, 'games', gameId, 'players', playerId), { note: 'extra' }),
    );
  });

  it('new documents with a foreign ID, an overlong name, or a preset lock', async () => {
    const game = { id: 'g', name: 'Sprint', isLocked: false };

    await setDoc(doc(visitor, 'games', 'g'), game);
    await expectDenied(setDoc(doc(visitor, 'games', 'g1'), game));
    await expectDenied(
      setDoc(doc(visitor, 'games', 'g2'), { ...game, id: 'g2', name: 'x'.repeat(61) }),
    );
    await expectDenied(setDoc(doc(visitor, 'games', 'g3'), { ...game, id: 'g3', isLocked: true }));
    await expectDenied(
      setDoc(doc(visitor, 'games', 'g', 'players', 'p'), { id: 'p', name: 'x'.repeat(31) }),
    );
  });

  it('any other collection', async () => {
    await expectDenied(getDoc(doc(visitor, 'other', 'a')));
    await expectDenied(setDoc(doc(visitor, 'other', 'a'), { a: 1 }));
  });
});
