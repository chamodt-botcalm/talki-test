import AsyncStorage from '@react-native-async-storage/async-storage';
import type { BackendUser } from '../api/user';

const KEY = 'talki:user';

function stripSensitive(user: BackendUser): BackendUser {
  const pk = (user as any)?.privateKey;

  // ✅ keep encrypted pk (backend uses CryptoJS AES -> starts with U2FsdGVkX1...)
  if (typeof pk === 'string' && pk.startsWith('U2FsdGVkX1')) {
    return user;
  }

  // remove any other privateKey
  const { privateKey, ...rest } = user as any;
  return rest as BackendUser;
}

export async function saveUser(user: BackendUser) {
  await AsyncStorage.setItem(KEY, JSON.stringify(stripSensitive(user)));
}

export async function getUser(): Promise<BackendUser | null> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as BackendUser) : null;
}

export async function clearUser() {
  await AsyncStorage.removeItem(KEY);
}
