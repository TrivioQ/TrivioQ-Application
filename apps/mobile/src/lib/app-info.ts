import { Platform } from 'react-native';
import Constants from 'expo-constants';

/** Build environment set by app.config.ts (from APP_ENV / the EAS build profile). */
export const APP_ENV: string = (Constants.expoConfig?.extra?.appEnv as string | undefined) ?? 'development';

/** The installed app version (app.config.ts `version`). */
export const APP_VERSION: string = Constants.expoConfig?.version ?? '0.0.0';

/** Sent on every API request so the backend can retire old builds (see apps/api middleware/app-version.ts). */
export function appHeaders(): Record<string, string> {
  return Platform.OS === 'ios' || Platform.OS === 'android' ? { 'X-App-Version': APP_VERSION, 'X-App-Platform': Platform.OS } : {};
}

/** Compare dotted numeric versions. Returns <0, 0, >0. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}
