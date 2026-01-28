import api from '../config/api';

/**
 * Backend API contracts (talki_backend-main)
 * Backend returns JSON with a `status` field (200/400/500), even when HTTP is 200.
 */

export type BackendUser = {
  _id: string;
  firstname: string;
  lastname: string;
  username: string;
  image: string;
  walletName: string;
  walletAddress: string;
  bio: string;
  fcmtoken?: string | null;
  privateKey?: string; // encrypted string in DB for talki-created wallets
  profileSetup?: number;
  privatekeyToAccount?: boolean;
  messagePreview?: boolean;
  notifications?: boolean;
};

function ensureOk<T extends { status: number }>(data: T, fallbackMsg: string): T {
  if (!data || typeof data.status !== 'number') {
    throw new Error(fallbackMsg);
  }
  if (data.status !== 200) {
    throw new Error((data as any).message || (data as any).msg || fallbackMsg);
  }
  return data;
}

export type NewUserBody = {
  walletId: string | null;
  walletName: string;
  token?: string | null;
};

/**
 * Create a user OR return existing user (backend behaviour).
 */
export async function newUser(payload: NewUserBody): Promise<BackendUser> {
  const { data } = await api.post('/newUser', payload);
  const ok = ensureOk<{ status: number; user: BackendUser }>(data, 'Failed to create user');
  return ok.user;
}

export type UpdateUserBody = {
  firstname: string;
  lastname: string;
  username: string;
  bio?: string;
};

export async function updateUser(userId: string, payload: UpdateUserBody): Promise<BackendUser> {
  const { data } = await api.post(`/editUser/${encodeURIComponent(userId)}`, payload);
  const ok = ensureOk<{ status: number; user: BackendUser }>(data, 'Failed to update user');
  return ok.user;
}

/**
 * Import / verify an account using username + plaintext privateKey (0x...).
 */
export async function checkUserAccount(username: string, privateKey: string): Promise<BackendUser> {
  const { data } = await api.post('/checkUserAccount', { username, privateKey });
  const ok = ensureOk<{ status: number; user: BackendUser }>(
    data,
    'Account not found or private key mismatch',
  );
  return ok.user;
}

export type SearchUserItem = {
  _id: string; // backend uses "newuser" for search results
  userid: string; // actual user _id
  firstname: string;
  lastname: string;
  username: string;
  image: string;
  walletName: string;
  walletAddress: string;
  bio: string;
  fcmtoken: string;
  createdat?: string;
};

export async function searchUser(term: string, id: string): Promise<SearchUserItem[]> {
  const { data } = await api.post('/searchUser', { term, id });
  const ok = ensureOk<{ status: number; users: SearchUserItem[] }>(data, 'Search failed');
  return ok.users || [];
}

export type UserWithBalances = BackendUser & { balances?: any[] };

/**
 * Fetch user by username and (optionally) update their FCM token in backend.
 * NOTE: Backend has a bug in balances lookup (uses user.userid). Prefer /getUserLedger for wallet.
 */
export async function getUserByUsername(
  username: string,
  token?: string | null,
): Promise<UserWithBalances | null> {
  const url = token
    ? `/getUser?username=${encodeURIComponent(username)}&token=${encodeURIComponent(token)}`
    : `/getUser?username=${encodeURIComponent(username)}`;

  const { data } = await api.get(url);
  if (!data || typeof data.status !== 'number') throw new Error('Failed to fetch user');
  if (data.status !== 200) return null;
  return data.data as UserWithBalances;
}

/** ✅ EXPORT මේ types ටික MessageList / Message_Screen වලට ඕන */
export type UserListItem = {
  _id: string; // list id
  userid: string; // other user id
  firstname: string;
  lastname: string;
  username: string;
  image: string;
  walletName: string;
  walletAddress: string;
  bio: string;
  fcmtoken: string;
  createdat?: string;
  muted?: boolean;
  archived?: boolean;
  pinned?: boolean;
  pinneOrder?: number;
  notifications?: boolean;
  blocked?: boolean;
  blockbyme?: boolean;
  unread?: number;
};

export type ChatListMessage = {
  _id: string;
  sender: string;
  reciever: string;
  message: string;
  type: string;
  replyto?: string;
  date: string;
  img?: string;
  recieverSeen?: boolean;
  recieverDeleted?: boolean;
  senderDeleted?: boolean;
  senderPinned?: boolean;
  recieverPinned?: boolean;
  status?: string;
};

/** ✅ EXPORT function: getUserList */
export async function getUserList(
  userId: string,
): Promise<{ users: UserListItem[]; msgs: ChatListMessage[]; totalUnread: number }> {
  const { data } = await api.get(`/getUserList?id=${encodeURIComponent(userId)}`);
  const ok = ensureOk<{ status: number; users: UserListItem[]; msgs: ChatListMessage[]; totalUnread: number }>(
    data,
    'Failed to load user list',
  );
  return {
    users: ok.users || [],
    msgs: ok.msgs || [],
    totalUnread: ok.totalUnread || 0,
  };
}

export async function getUserListCall(userId: string): Promise<UserListItem[]> {
  const { data } = await api.get(`/getUserListCall?id=${encodeURIComponent(userId)}`);
  const ok = ensureOk<{ status: number; users: UserListItem[] }>(data, 'Failed to load call user list');
  return ok.users || [];
}

export async function blockUser(id: string, blockid: string, blocked: boolean): Promise<void> {
  const { data } = await api.post('/blockUser', { id, blockid, blocked });
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to block user');
}

export async function setShowNotifications(id: string, notifications: boolean): Promise<BackendUser> {
  const { data } = await api.post('/setShowNotifications', { id, notifications });
  const ok = ensureOk<{ status: number; user: BackendUser }>(data, 'Failed to update notification settings');
  return ok.user;
}

export async function setMessagePreview(id: string, messagePreview: boolean): Promise<BackendUser> {
  const { data } = await api.post('/setMessagePreview', { id, messagePreview });
  const ok = ensureOk<{ status: number; user: BackendUser }>(data, 'Failed to update message preview setting');
  return ok.user;
}

export async function userNotification(id: string, notification: boolean): Promise<void> {
  const { data } = await api.get(
    `/userNotification?id=${encodeURIComponent(id)}&notification=${encodeURIComponent(String(notification))}`,
  );
  ensureOk<{ status: number; msg?: string }>(data, 'Failed to update chat notifications');
}
