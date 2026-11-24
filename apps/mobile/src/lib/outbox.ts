import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AxiosError } from 'axios';
import { toast } from 'sonner-native';
import apiClient from '../api/client';
import { auth } from '../config/firebase';
import i18n from '../i18n';

/**
 * Offline outbox for SAFE writes (mark notification read, friend requests, preference changes...).
 *
 * `sendOrQueue` tries the request; if the device has no connection it is saved to disk and
 * replayed later (`flushOutbox`, on reconnect / sign-in) in order, with the SAME Idempotency-Key,
 * so a request that actually reached the server but whose response was lost is not applied twice.
 *
 * NOT for time-critical writes: answering a drop depends on a server-side timer, so those fail fast.
 * Items are tied to the signed-in user and wiped on sign-out.
 */
const STORAGE_KEY = '@trivioq/outbox';
const MAX_ITEMS = 50;
const MAX_ATTEMPTS = 5;

export interface OutboxRequest {
  method: 'post' | 'put' | 'delete';
  url: string;
  data?: unknown;
}

interface OutboxItem extends OutboxRequest {
  id: string; // doubles as the Idempotency-Key
  uid: string;
  attempts: number;
  createdAt: number;
}

export function newIdempotencyKey(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** True when the request never got an HTTP response (offline, DNS, timeout, connection reset). */
function isNetworkError(error: unknown): boolean {
  const e = error as AxiosError;
  return !!e && e.isAxiosError === true && !e.response;
}

async function load(): Promise<OutboxItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as OutboxItem[]) : [];
  } catch {
    return [];
  }
}

const save = (items: OutboxItem[]) => AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));

function send(req: OutboxRequest, key: string) {
  return apiClient.request({ method: req.method, url: req.url, data: req.data, headers: { 'Idempotency-Key': key } });
}

export async function sendOrQueue<T = unknown>(req: OutboxRequest): Promise<{ queued: boolean; data?: T }> {
  const key = newIdempotencyKey();
  try {
    const res = await send(req, key);
    return { queued: false, data: res.data as T };
  } catch (error) {
    const uid = auth.currentUser?.uid;
    if (!isNetworkError(error) || !uid) throw error;
    const items = await load();
    items.push({ ...req, id: key, uid, attempts: 0, createdAt: Date.now() });
    await save(items.slice(-MAX_ITEMS)); // keep the newest if the user is offline for a very long time
    toast.info(i18n.t('common.savedOffline'));
    return { queued: true };
  }
}

let flushing = false;

/** Replay queued writes for the current user. Safe to call often; concurrent calls collapse into one. */
export async function flushOutbox(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (flushing || !uid) return;
  flushing = true;
  try {
    let items = await load();
    for (const item of items.filter((i) => i.uid === uid)) {
      try {
        await send(item, item.id);
        items = items.filter((i) => i.id !== item.id);
      } catch (error) {
        if (isNetworkError(error)) break; // still offline — keep order, try again later
        const status = (error as AxiosError).response?.status ?? 0;
        // 4xx (except timeout / rate-limit) will never succeed on retry; 5xx gets a few more chances.
        const permanent = status >= 400 && status < 500 && status !== 408 && status !== 429;
        item.attempts += 1;
        if (permanent || item.attempts >= MAX_ATTEMPTS) items = items.filter((i) => i.id !== item.id);
      }
    }
    await save(items);
  } finally {
    flushing = false;
  }
}

/** Forget everything queued (sign-out) so one account's writes never replay under another. */
export async function clearOutbox(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
}
