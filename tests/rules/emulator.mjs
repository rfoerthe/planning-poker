/** Access to the emulator that bypasses the rules, for test data only. */
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

export const projectId = 'demo-planning-poker';

const host = process.env.FIRESTORE_EMULATOR_HOST;
if (!host) {
  throw new Error('No Firestore emulator. Run these tests with: pnpm test:rules');
}

export const emulator = { host: host.split(':')[0], port: Number(host.split(':')[1]) };

export const adminDb = getFirestore(initializeApp({ projectId }));

export const clearFirestore = async () => {
  const response = await fetch(
    `http://${host}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
  if (!response.ok) throw new Error(`Clearing the emulator failed: ${response.status}`);
};
