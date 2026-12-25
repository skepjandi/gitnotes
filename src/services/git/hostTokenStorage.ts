import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Token of a GitLab / Gitea / Forgejo session, kept in the Keychain / Keystore.
 * `key` is also the AsyncStorage key versions up to 1.9.3 used, where the token
 * was readable in plain text; any copy found there is moved and erased.
 */
const secureKey = (key: string): string => key.replace(/[^A-Za-z0-9._-]/g, '_');

export async function writeHostSessionToken(key: string, token: string): Promise<void> {
  if (Platform.OS === 'web') return AsyncStorage.setItem(key, token);
  await SecureStore.setItemAsync(secureKey(key), token);
  await AsyncStorage.removeItem(key);
}

export async function readHostSessionToken(key: string): Promise<string | null> {
  const legacy = await AsyncStorage.getItem(key);
  if (Platform.OS === 'web') return legacy;
  if (legacy === null) return SecureStore.getItemAsync(secureKey(key));
  await writeHostSessionToken(key, legacy);
  return legacy;
}

export async function deleteHostSessionToken(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
  if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(secureKey(key));
}

/** Erases the per-host plain-text copies versions up to 1.9.3 wrote and never read. */
export async function eraseLegacyHostTokenCopies(provider: 'gitea' | 'forgejo'): Promise<void> {
  const copies = (await AsyncStorage.getAllKeys()).filter(
    (key) => key.startsWith(`@gitnotes:${provider}:`) && /_(token|base_url)$/.test(key),
  );
  if (copies.length > 0) await AsyncStorage.multiRemove(copies);
}
