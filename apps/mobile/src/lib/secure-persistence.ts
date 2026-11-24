import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Storage adapter for Firebase Auth's React Native persistence, backed by the OS keychain / keystore
 * (expo-secure-store) instead of plain AsyncStorage. The Firebase session — including the long-lived
 * refresh token — lives here, so it must not sit in an unencrypted file.
 *
 * Things SecureStore needs that AsyncStorage didn't:
 *  - Keys may only contain [A-Za-z0-9._-]; Firebase's keys contain ':' and '[]', so keys are encoded.
 *  - Values should stay small (some platforms reject > ~2 KB), so values are split into chunks.
 *  - Migration: a session written by an older app version in AsyncStorage is moved over on first read,
 *    so existing users stay signed in.
 *  - iOS keeps keychain items after the app is uninstalled. On a fresh install (AsyncStorage marker
 *    missing) the listed keys are wiped, so a reinstall never resurrects a previous session.
 */
const CHUNK_SIZE = 1500; // characters; well under the ~2 KB limit even with multi-byte characters
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
const INSTALL_MARKER = '@trivioq/installMarker';

const encodeKey = (key: string) => 'tq_' + key.replace(/[^A-Za-z0-9._-]/g, '_');
const countKey = (encoded: string) => `${encoded}.n`;
const chunkKey = (encoded: string, i: number) => `${encoded}.${i}`;

async function readCount(encoded: string): Promise<number | null> {
  const raw = await SecureStore.getItemAsync(countKey(encoded), OPTIONS);
  const n = raw === null ? NaN : parseInt(raw, 10);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

async function removeChunks(encoded: string, fromIndex = 0) {
  const n = await readCount(encoded);
  if (n === null) return;
  for (let i = fromIndex; i < n; i++) await SecureStore.deleteItemAsync(chunkKey(encoded, i), OPTIONS);
  if (fromIndex === 0) await SecureStore.deleteItemAsync(countKey(encoded), OPTIONS);
}

async function secureSet(key: string, value: string) {
  const encoded = encodeKey(key);
  const chunks = value.match(new RegExp(`[\\s\\S]{1,${CHUNK_SIZE}}`, 'g')) ?? [''];
  const previous = await readCount(encoded);
  for (let i = 0; i < chunks.length; i++) await SecureStore.setItemAsync(chunkKey(encoded, i), chunks[i], OPTIONS);
  await SecureStore.setItemAsync(countKey(encoded), String(chunks.length), OPTIONS); // written last: marks the value complete
  if (previous !== null && previous > chunks.length) {
    for (let i = chunks.length; i < previous; i++) await SecureStore.deleteItemAsync(chunkKey(encoded, i), OPTIONS); // drop stale tail
  }
}

async function secureGet(key: string): Promise<string | null> {
  const encoded = encodeKey(key);
  const n = await readCount(encoded);
  if (n === null) return null;
  const parts: string[] = [];
  for (let i = 0; i < n; i++) {
    const part = await SecureStore.getItemAsync(chunkKey(encoded, i), OPTIONS);
    if (part === null) return null; // incomplete / corrupted — behave as "signed out"
    parts.push(part);
  }
  return parts.join('');
}

export function createSecurePersistence(wipeOnFreshInstall: string[] = []) {
  let freshInstallCheck: Promise<void> | null = null;
  const ensureFreshInstallHandled = () =>
    (freshInstallCheck ??= (async () => {
      if ((await AsyncStorage.getItem(INSTALL_MARKER)) !== null) return;
      for (const key of wipeOnFreshInstall) await removeChunks(encodeKey(key));
      await AsyncStorage.setItem(INSTALL_MARKER, String(Date.now()));
    })().catch((error) => {
      console.error('Fresh-install cleanup failed:', error);
    }));

  return {
    async getItem(key: string): Promise<string | null> {
      await ensureFreshInstallHandled();
      const secure = await secureGet(key);
      if (secure !== null) return secure;

      // One-time migration from the old plaintext AsyncStorage location.
      const legacy = await AsyncStorage.getItem(key);
      if (legacy !== null) {
        await secureSet(key, legacy);
        await AsyncStorage.removeItem(key);
        return legacy;
      }
      return null;
    },
    async setItem(key: string, value: string): Promise<void> {
      await ensureFreshInstallHandled();
      await secureSet(key, value);
    },
    async removeItem(key: string): Promise<void> {
      await removeChunks(encodeKey(key));
      await AsyncStorage.removeItem(key); // also clear any legacy copy
    },
  };
}
