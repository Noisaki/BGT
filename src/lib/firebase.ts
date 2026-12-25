import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getDatabase, type Database } from 'firebase/database';
import { FIREBASE_CONFIG } from './constants';

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Database | null = null;

try {
  appInstance = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  authInstance = getAuth(appInstance);
  dbInstance = getDatabase(appInstance, FIREBASE_CONFIG.databaseURL);
} catch (err) {
  console.warn('[BGT] Firebase initialization warning:', err);
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;

export function hasFirebase(): boolean {
  return Boolean(dbInstance);
}
