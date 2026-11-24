import { initializeApp, getApps, getApp } from 'firebase/app';
import { initializeAuth } from 'firebase/auth';
// @ts-ignore
import { getReactNativePersistence } from 'firebase/auth';
import { env } from './env';
import { createSecurePersistence } from '../lib/secure-persistence';

const firebaseConfig = {
  apiKey: env.FIREBASE_API_KEY,
  authDomain: env.FIREBASE_AUTH_DOMAIN,
  projectId: env.FIREBASE_PROJECT_ID,
  storageBucket: env.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.FIREBASE_MESSAGING_SENDER_ID,
  appId: env.FIREBASE_APP_ID,
  measurementId: env.FIREBASE_MEASUREMENT_ID,
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// The Firebase session (incl. the long-lived refresh token) is kept in the OS keychain / keystore, not
// in plain AsyncStorage. Passing Firebase's own storage key makes a reinstall start signed out on iOS
// (keychain items otherwise survive an uninstall).
const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(createSecurePersistence([`firebase:authUser:${env.FIREBASE_API_KEY}:[DEFAULT]`])),
});

export { app, auth };
