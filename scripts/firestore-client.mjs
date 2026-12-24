/**
 * Firestore access for the maintenance scripts. Uses the Admin SDK, because the
 * security rules deny browser clients what the scripts are for: listing all
 * sessions and changing the deletion lock.
 *
 * The project comes from VITE_FB_PROJECT_ID, the credentials from Google's
 * Application Default Credentials (GOOGLE_APPLICATION_CREDENTIALS or gcloud).
 * Both may be set in .env. With FIRESTORE_EMULATOR_HOST set, the SDK talks to
 * the emulator and needs no credentials.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.VITE_FB_PROJECT_ID?.trim();

if (!projectId) {
  console.error('Missing VITE_FB_PROJECT_ID. Set it in .env or export it.');
  process.exit(1);
}

// Checked up front: the Firestore client reports missing credentials outside the
// calling promise, which would end the script with a bare stack trace.
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  try {
    await applicationDefault().getAccessToken();
  } catch (error) {
    console.error(
      `No usable admin credentials: ${error.message}\n` +
        'Point GOOGLE_APPLICATION_CREDENTIALS to a service account key, see docs/setup-installation.md.',
    );
    process.exit(1);
  }
}

export const db = getFirestore(initializeApp({ projectId }));

export const gamesCollectionName = 'games';
export const playersCollectionName = 'players';

/** Closes the Firestore connection so the script's process can exit. */
export const closeFirestore = () => db.terminate();

/** Firestore Timestamp, Date or undefined -> ISO string. */
export const toIsoString = (value) => {
  if (!value) return '';
  if (typeof value.toDate === 'function') return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return String(value);
};
