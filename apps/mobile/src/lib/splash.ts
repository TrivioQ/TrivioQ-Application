import * as SplashScreen from 'expo-splash-screen';

/**
 * Keeps the native splash screen up until the app knows what to show first (auth state restored and,
 * when signed in, the profile loaded) — instead of flashing a blank screen. `hideSplash` is idempotent.
 * A safety timeout guarantees the splash can never get stuck if something never resolves.
 */
let hidden = false;

export function holdSplash() {
  SplashScreen.preventAutoHideAsync().catch(() => undefined);
  setTimeout(hideSplash, 10_000);
}

export function hideSplash() {
  if (hidden) return;
  hidden = true;
  SplashScreen.hideAsync().catch(() => undefined);
}
