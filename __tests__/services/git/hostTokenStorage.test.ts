import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  deleteHostSessionToken,
  eraseLegacyHostTokenCopies,
  readHostSessionToken,
  writeHostSessionToken,
} from '@/services/git/hostTokenStorage';

jest.mock('expo-secure-store', () => {
  const items = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => items.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => void items.set(key, value)),
    deleteItemAsync: jest.fn(async (key: string) => void items.delete(key)),
  };
});

const KEY = '@gitnotes:gitea_token';

describe('host session token storage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    await deleteHostSessionToken(KEY);
  });

  it('keeps the token out of AsyncStorage', async () => {
    await writeHostSessionToken(KEY, 'secret');

    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
    await expect(readHostSessionToken(KEY)).resolves.toBe('secret');
  });

  it('uses a key the Keychain accepts', async () => {
    await writeHostSessionToken(KEY, 'secret');

    expect(jest.mocked(SecureStore.setItemAsync).mock.lastCall?.[0]).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it('moves a plain-text token from an older version', async () => {
    await AsyncStorage.setItem(KEY, 'old');

    await expect(readHostSessionToken(KEY)).resolves.toBe('old');
    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
    await expect(readHostSessionToken(KEY)).resolves.toBe('old');
  });

  it('forgets a deleted token', async () => {
    await writeHostSessionToken(KEY, 'secret');
    await deleteHostSessionToken(KEY);

    await expect(readHostSessionToken(KEY)).resolves.toBeNull();
  });

  it('erases only the per-host copies of that provider', async () => {
    await AsyncStorage.multiSet([
      ['@gitnotes:gitea:acc:gitea:host_token', 'secret'],
      ['@gitnotes:gitea:acc:gitea:host_base_url', 'https://host'],
      ['@gitnotes:gitea_user', '{}'],
      ['@gitnotes:forgejo:acc:forgejo:host_token', 'other'],
    ]);

    await eraseLegacyHostTokenCopies('gitea');

    expect([...(await AsyncStorage.getAllKeys())].sort()).toEqual([
      '@gitnotes:forgejo:acc:forgejo:host_token',
      '@gitnotes:gitea_user',
    ]);
  });
});
