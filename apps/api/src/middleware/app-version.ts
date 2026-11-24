import { NextFunction, Request, Response } from 'express';
import { getSetting } from '../utils/settings';

/**
 * Lets the backend retire old app builds and go into maintenance mode.
 *
 * Mobile sends `X-App-Version` (e.g. "1.2.0") and `X-App-Platform` ("ios" | "android").
 * Settings (Admin → App Settings), all optional:
 *   min_app_version_ios / min_app_version_android  (default "0.0.0" = no minimum)
 *   latest_app_version                              (informational, shown by /v1/info)
 *   maintenance_mode ("true"/"false") + maintenance_message
 *
 * Requests without the headers (web, admin, older clients) are never blocked by the
 * version check. /health, /v1/info and public legal content are always reachable so a
 * blocked app can still show its "please update" screen and policies.
 */
const EXEMPT_PREFIXES = ['/health', '/v1/info', '/v1/legal', '/v1/faqs'];

/** Compare dotted numeric versions. Returns <0, 0, >0. Non-numeric parts count as 0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export async function appVersionGate(req: Request, res: Response, next: NextFunction) {
  if (EXEMPT_PREFIXES.some((p) => req.path === p || req.path.startsWith(p + '/'))) return next();

  try {
    // Admin tooling keeps working during maintenance.
    if (!req.path.startsWith('/v1/admin') && (await getSetting('maintenance_mode', 'false')) === 'true') {
      return res.status(503).json({ error: 'MAINTENANCE', message: await getSetting('maintenance_message', 'TrivioQ is down for maintenance. Please try again shortly.') });
    }

    const version = req.header('X-App-Version');
    const platform = req.header('X-App-Platform')?.toLowerCase();
    if (version && (platform === 'ios' || platform === 'android')) {
      const min = await getSetting(`min_app_version_${platform}`, '0.0.0');
      if (compareVersions(version, min) < 0) {
        return res.status(426).json({ error: 'UPGRADE_REQUIRED', message: 'Please update TrivioQ to continue.', minVersion: min });
      }
    }
  } catch (error) {
    console.error('[app-version] gate check failed (allowing request):', error);
  }
  next();
}
