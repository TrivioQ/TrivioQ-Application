import * as admin from 'firebase-admin';
import { env } from '../config/env';

/**
 * Single source of truth for Firebase Admin initialization.
 *
 * Every module that uses firebase-admin MUST import this file (a bare
 * side-effect import is enough). Never call admin.initializeApp() elsewhere:
 * a credential-less default app created first would win and break token
 * verification ("Unable to detect a Project Id").
 */
export function initFirebaseAdmin(): admin.app.App {
  if (admin.apps.length) return admin.apps[0] as admin.app.App;

  const projectId = process.env.FIREBASE_PROJECT_ID || undefined;

  if (env.FIREBASE_SERVICE_ACCOUNT_PATH) {
    console.log(`Firebase Admin: initializing from service account file: ${env.FIREBASE_SERVICE_ACCOUNT_PATH}`);
    return admin.initializeApp({ credential: admin.credential.cert(env.FIREBASE_SERVICE_ACCOUNT_PATH), projectId });
  }

  if (env.FIREBASE_SERVICE_ACCOUNT && env.FIREBASE_SERVICE_ACCOUNT !== '{}') {
    try {
      console.log('Firebase Admin: initializing from service account JSON string.');
      return admin.initializeApp({ credential: admin.credential.cert(JSON.parse(env.FIREBASE_SERVICE_ACCOUNT)), projectId });
    } catch (e) {
      console.error('Firebase Admin: failed to parse FIREBASE_SERVICE_ACCOUNT JSON string.', e);
    }
  }

  console.warn('Firebase Admin: no service account found, falling back to default credentials.');
  return admin.initializeApp(projectId ? { projectId } : undefined);
}

initFirebaseAdmin();
