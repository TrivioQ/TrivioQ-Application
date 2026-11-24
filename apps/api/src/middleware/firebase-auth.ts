import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';
import { prisma } from '@trivioq/database';

import { env } from '../config/env';
import { getRedis } from '../lib/redis';

export type DecodedToken = admin.auth.DecodedIdToken;

// Initialize Firebase Admin if it hasn't been initialized yet.
if (!admin.apps.length) {
  try {
    let config = {};

    if (env.FIREBASE_SERVICE_ACCOUNT_PATH) {
      config = {
        credential: admin.credential.cert(env.FIREBASE_SERVICE_ACCOUNT_PATH),
      };
      console.log(`Firebase Admin: Initializing with service account from file: ${env.FIREBASE_SERVICE_ACCOUNT_PATH}`);
    } else if (env.FIREBASE_SERVICE_ACCOUNT && env.FIREBASE_SERVICE_ACCOUNT !== '{}') {
      try {
        const serviceAccount = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT);
        config = {
          credential: admin.credential.cert(serviceAccount),
        };
        console.log('Firebase Admin: Initializing with service account from JSON string.');
      } catch (e) {
        console.error('Firebase Admin: Failed to parse FIREBASE_SERVICE_ACCOUNT JSON string.', e);
      }
    } else {
      console.warn('Firebase Admin: No service account found. Falling back to default credentials.');
    }

    admin.initializeApp(config);
    console.log('Firebase Admin initialized for authentication.');
  } catch (error) {
    console.error('Firebase Admin initialization error:', error);
  }
}

/**
 * verifyFirebaseToken — lightweight middleware used by the /auth/sync route.
 * Sets req.firebaseUid and req.firebaseEmail; does NOT look up Postgres.
 */
export const verifyFirebaseToken = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or malformed token' });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await admin.auth().verifyIdToken(token);
    (req as any).firebaseUid = decodedToken.uid;
    (req as any).firebaseEmail = decodedToken.email;
    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

/**
 * verifyAnyFirebaseToken — lightweight dual-mode middleware (no Postgres
 * lookup), the session-cookie-aware counterpart of verifyFirebaseToken. Used by
 * the admin router, which receives session cookies as Bearer from the admin
 * app's proxy. NOTE: /auth/sync must stay on verifyFirebaseToken (idToken-only)
 * because it receives a raw idToken at login to mint the session cookie.
 */
export const verifyAnyFirebaseToken = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or malformed token' });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decodedToken = await verifyAnyToken(token);
    (req as any).firebaseUid = decodedToken.uid;
    (req as any).firebaseEmail = decodedToken.email;
    next();
  } catch (error) {
    console.error('Firebase token verification failed:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

/**
 * requireAuth — full auth middleware for all protected routes.
 * Verifies the Firebase Bearer token AND resolves the internal Postgres userId.
 *
 * After this middleware runs, handlers can safely read:
 *   (req as any).userId      — Postgres user UUID
 *   (req as any).firebaseUid — Firebase UID
 */
export const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or malformed token' });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);
    const firebaseUid = decoded.uid;

    const user = await prisma.user.findUnique({
      where: { firebaseUid },
      select: { id: true, accountStatus: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found. Please complete sign-up.' });
    }

    // Firebase tokens stay valid for up to an hour (ID token) or 14 days (session
    // cookie) after an account is scheduled for deletion. Cut access off here.
    // Reactivation goes through /auth/reactivate (verifyFirebaseToken), not this path.
    if (user.accountStatus === 'PENDING_DELETION') {
      return res.status(403).json({ error: 'ACCOUNT_PENDING_DELETION', message: 'Your account is scheduled for deletion.' });
    }

    (req as any).userId = user.id;
    (req as any).firebaseUid = firebaseUid;
    next();
  } catch (error: any) {
    console.error('[requireAuth] Token verification failed:', error);

    if (error.code === 'auth/id-token-expired') {
      return res.status(401).json({
        error: 'Unauthorized: Session expired',
        code: 'auth/id-token-expired',
      });
    }

    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};


/**
 * Resolve a Firebase uid to the Postgres user, cached in Redis for a short TTL so a
 * busy client doesn't cost one DB round-trip per request. Only FOUND users are cached
 * (a brand-new sign-up must not be served a stale "not found"). The TTL also bounds
 * how long a status change (e.g. scheduled deletion) can go unnoticed.
 */
const SESSION_USER_TTL_SEC = 30;
async function lookupSessionUser(firebaseUid: string): Promise<{ id: string; accountStatus: string } | null> {
  const key = `session-user:${firebaseUid}`;
  const redis = getRedis();
  try {
    const hit = await redis.get(key);
    if (hit) return JSON.parse(hit);
  } catch {
    /* fall through to the database */
  }
  const user = await prisma.user.findUnique({ where: { firebaseUid }, select: { id: true, accountStatus: true } });
  if (user) {
    try {
      await redis.set(key, JSON.stringify(user), 'EX', SESSION_USER_TTL_SEC);
    } catch {
      /* best-effort */
    }
  }
  return user;
}

/** Forget the cached lookup — call when an account's status changes (delete / reactivate). */
export async function forgetSessionUser(firebaseUid: string): Promise<void> {
  try {
    await getRedis().del(`session-user:${firebaseUid}`);
  } catch {
    /* ignore */
  }
}

/**
 * verifyAnyToken — accepts either a Firebase session cookie (web/admin) or a
 * Firebase ID token (mobile Client SDK). Session cookies are tried first; if
 * that fails we fall back to ID-token verification so mobile's short-lived
 * Bearer flow keeps working unchanged. Both return the same DecodedIdToken.
 */
export async function verifyAnyToken(token: string): Promise<DecodedToken> {
  try {
    return await admin.auth().verifySessionCookie(token, false);
  } catch {
    return await admin.auth().verifyIdToken(token);
  }
}

/**
 * requireSession — protected-route middleware replacing requireAuth.
 * Dual-mode: verifies a session cookie OR an ID token, then resolves the
 * Postgres userId. Same request additions and 401 shape as requireAuth so the
 * client-side 401/logout handling keeps working.
 */
export const requireSession = async (req: Request, res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;

  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing or malformed token' });
  }

  const token = authHeader.split('Bearer ')[1];

  try {
    const decoded = await verifyAnyToken(token);
    const firebaseUid = decoded.uid;

    const user = await lookupSessionUser(firebaseUid);

    if (!user) {
      return res.status(404).json({ error: 'User not found. Please complete sign-up.' });
    }

    // Firebase tokens stay valid for up to an hour (ID token) or 14 days (session
    // cookie) after an account is scheduled for deletion. Cut access off here.
    // Reactivation goes through /auth/reactivate (verifyFirebaseToken), not this path.
    if (user.accountStatus === 'PENDING_DELETION') {
      return res.status(403).json({ error: 'ACCOUNT_PENDING_DELETION', message: 'Your account is scheduled for deletion.' });
    }

    (req as any).userId = user.id;
    (req as any).firebaseUid = firebaseUid;
    next();
  } catch (error: any) {
    console.error('[requireSession] Token verification failed:', error);

    if (error.code === 'auth/id-token-expired' || error.code === 'auth/session-cookie-expired') {
      return res.status(401).json({
        error: 'Unauthorized: Session expired',
        code: 'auth/id-token-expired',
      });
    }

    return res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};
