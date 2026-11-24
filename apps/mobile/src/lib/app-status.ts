import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import axios from 'axios';
import { env } from '../config/env';
import { APP_VERSION, appHeaders, compareVersions } from './app-info';

/**
 * Global "can this build run at all?" state.
 * - update_required: the API says this build is older than the minimum supported version.
 * - maintenance:     the API is in maintenance mode.
 * Set from the startup check below and from the API client when it sees 426 / 503 MAINTENANCE.
 */
export type AppStatus = { kind: 'ok' } | { kind: 'update_required'; minVersion?: string } | { kind: 'maintenance'; message?: string };

let status: AppStatus = { kind: 'ok' };
const listeners = new Set<() => void>();

export function setAppStatus(next: AppStatus) {
  if (next.kind === status.kind) return; // avoid re-render storms when many requests fail at once
  status = next;
  listeners.forEach((l) => l());
}

export function useAppStatus(): AppStatus {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => status,
  );
}

/** Ask the (public) /v1/info endpoint whether this build is still supported. Failures never block the app. */
export async function checkAppVersion(): Promise<void> {
  try {
    const { data } = await axios.get<{ minAppVersion?: { ios?: string; android?: string }; maintenance?: boolean }>(`${env.API_URL}/v1/info`, { headers: appHeaders(), timeout: 10_000 });
    if (data.maintenance) return; // the API itself will answer 503 MAINTENANCE with the message
    const min = Platform.OS === 'ios' ? data.minAppVersion?.ios : Platform.OS === 'android' ? data.minAppVersion?.android : undefined;
    if (min && compareVersions(APP_VERSION, min) < 0) setAppStatus({ kind: 'update_required', minVersion: min });
  } catch {
    /* offline or API down — don't block the app on a failed check */
  }
}
