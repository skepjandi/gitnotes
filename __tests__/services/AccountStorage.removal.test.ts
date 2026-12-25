import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { AccountStorage } from '@/services/AccountStorage';
import AuthService from '@/services/AuthService';

const stored = new Map<string, string>();

async function connect(login: string, provider: 'github' | 'gitea' = 'github') {
  const account = await AccountStorage.addAccount(`${login}-token`, {
    id: login.length,
    login,
    name: login,
    email: '',
    avatarUrl: '',
  } as never);
  const host = await AccountStorage.upsertHostConnection({
    accountId: account.id,
    provider,
    instanceBaseUrl: null,
    hostLogin: login,
    hostUserId: login.length,
    name: login,
    email: null,
    avatarUrl: null,
    token: `${login}-token`,
  });
  return { account, host };
}

describe('accounts', () => {
  beforeEach(async () => {
    stored.clear();
    await AsyncStorage.clear();
    jest.spyOn(SecureStore, 'getItemAsync').mockImplementation(async (key) => stored.get(key) ?? null);
    jest.spyOn(SecureStore, 'setItemAsync').mockImplementation(async (key, value) => void stored.set(key, value));
    jest.spyOn(SecureStore, 'deleteItemAsync').mockImplementation(async (key) => void stored.delete(key));
  });

  it('reports the account the user switched to as active', async () => {
    const home = await connect('home');
    const work = await connect('work-account');
    await AuthService.switchAccount(home.account.id);
    expect((await AuthService.getActiveSummary())?.account.login).toBe('home');

    await AuthService.switchAccount(work.account.id);

    expect((await AuthService.getActiveSummary())?.account.login).toBe('work-account');
  });

  it('leaves no secret of a removed account behind', async () => {
    const home = await connect('home');
    const work = await connect('work-account');
    await AccountStorage.setSshKey(work.host.id, { privateKey: 'work-private', publicKey: 'work-public' });

    await AccountStorage.removeAccount(work.account.id);

    expect([...stored.values()].filter((value) => value.includes('work'))).toEqual([]);
    expect((await AccountStorage.listAccounts()).map((account) => account.id)).toEqual([home.account.id]);
    await expect(AccountStorage.getHostToken(home.host.id)).resolves.toBe('home-token');
  });

  it('activates a remaining account when the active one is removed', async () => {
    const home = await connect('home');
    const work = await connect('work-account');
    await AuthService.switchAccount(work.account.id);

    await AccountStorage.removeAccount(work.account.id);

    await expect(AccountStorage.getActiveAccountId()).resolves.toBe(home.account.id);
    await expect(AccountStorage.getActiveHostId()).resolves.toBe(home.host.id);
  });
});
