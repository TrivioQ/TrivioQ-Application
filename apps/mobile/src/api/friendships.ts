import apiClient from './client';
import { sendOrQueue } from '../lib/outbox';

export interface FriendUser {
  id: string;
  username: string;
  displayName: string | null;
  profilePicture: string | null;
}

export interface AcceptedFriendship {
  friendshipId: string;
  friend: FriendUser;
  createdAt: string;
}

export interface PendingRequest {
  requestId: string;
  user: FriendUser;
  createdAt: string;
}

export interface FriendshipsData {
  accepted: AcceptedFriendship[];
  incomingRequests: PendingRequest[];
  outgoingRequests: PendingRequest[];
}

export const fetchFriendships = async (): Promise<FriendshipsData> => {
  const response = await apiClient.get('/v1/friendships');
  return response.data;
};

// Request / accept / decline are queued when the device is offline and replayed on reconnect
// (see lib/outbox.ts). They resolve with `{ queued: true }` in that case.
type QueuedResult = { queued?: boolean } & Record<string, unknown>;
const queueable = async (url: string, data: unknown): Promise<QueuedResult> => {
  const result = await sendOrQueue<QueuedResult>({ method: 'post', url, data });
  return result.queued ? { queued: true } : (result.data ?? {});
};

export const sendFriendRequest = (addresseeId: string) => queueable('/v1/friendships/request', { addresseeId });
export const acceptFriendRequest = (requestId: string) => queueable('/v1/friendships/accept', { requestId });
export const declineFriendRequest = (requestId: string) => queueable('/v1/friendships/decline', { requestId });

export const removeFriend = async (friendshipId: string) => {
  const response = await apiClient.delete(`/v1/friendships/remove/${friendshipId}`);
  return response.data;
};

export const blockUser = async (userIdToBlock: string) => {
  const response = await apiClient.post('/v1/friendships/block', { userIdToBlock });
  return response.data;
};
