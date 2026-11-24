import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';

/**
 * Referral codes arrive via invite links (`trivioq://signup?referral=CODE`, or the web
 * `https://…/signup?referral=CODE` when opened as a universal link). The code is stored until the
 * next account is created, because the user may sign up with Google (no form) or minutes later.
 */
const STORAGE_KEY = '@trivioq/pendingReferral';
// Same rule the web app and API apply: short codes, or legacy user UUIDs.
const REFERRAL_RE = /^[A-Za-z0-9-]{1,64}$/;

export function referralFromUrl(url: string): string | null {
  try {
    const value = Linking.parse(url).queryParams?.referral;
    const code = Array.isArray(value) ? value[0] : value;
    return typeof code === 'string' && REFERRAL_RE.test(code) ? code : null;
  } catch {
    return null;
  }
}

export async function captureReferralFromUrl(url: string | null): Promise<void> {
  const code = url ? referralFromUrl(url) : null;
  if (code) await AsyncStorage.setItem(STORAGE_KEY, code);
}

export const getPendingReferral = () => AsyncStorage.getItem(STORAGE_KEY);
export const clearPendingReferral = () => AsyncStorage.removeItem(STORAGE_KEY);
