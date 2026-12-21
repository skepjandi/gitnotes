/**
 * AccountStorage: arbitrary-host SSH data.
 *
 * Host-key pins are public fingerprints kept in AsyncStorage; per-server
 * private keys and passphrases live only in SecureStore.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { AccountStorage } from '@/services/AccountStorage';

const SERVER = 'git.example.com:22';
const key = { privateKey: 'PRIV', publicKey: 'PUB', passphrase: 'pw', username: 'deploy' };

beforeEach(async () => {
  await AsyncStorage.clear();
  for (const part of ['private', 'public', 'meta']) {
    await SecureStore.deleteItemAsync(`gitnotes_ssh_server_${part}_git.example.com_22`);
    await SecureStore.deleteItemAsync(`gitnotes_ssh_server_${part}_git.example.com_2222`);
  }
});

describe('known SSH hosts (host-key pins)', () => {
  it('has no pin until one is stored', async () => {
    await expect(AccountStorage.getKnownSshHost(SERVER)).resolves.toBeNull();
  });

  it('stores a pin with the time it was made', async () => {
    const before = Date.now();
    await AccountStorage.setKnownSshHost(SERVER, { fingerprint: 'SHA256:a', keyType: 'ssh-ed25519' });

    const pin = await AccountStorage.getKnownSshHost(SERVER);

    expect(pin).toMatchObject({ fingerprint: 'SHA256:a', keyType: 'ssh-ed25519' });
    expect(pin?.pinnedAt).toBeGreaterThanOrEqual(before);
  });

  it('replaces the pin when the user accepts a new key', async () => {
    await AccountStorage.setKnownSshHost(SERVER, { fingerprint: 'SHA256:old', keyType: 'ssh-rsa' });
    await AccountStorage.setKnownSshHost(SERVER, { fingerprint: 'SHA256:new', keyType: 'ssh-ed25519' });

    await expect(AccountStorage.getKnownSshHost(SERVER)).resolves.toMatchObject({
      fingerprint: 'SHA256:new',
      keyType: 'ssh-ed25519',
    });
  });

  it('keeps pins for different servers and ports apart', async () => {
    await AccountStorage.setKnownSshHost('a.example:22', { fingerprint: 'SHA256:a', keyType: 'ssh-ed25519' });
    await AccountStorage.setKnownSshHost('a.example:2222', { fingerprint: 'SHA256:b', keyType: 'ssh-ed25519' });

    expect((await AccountStorage.getKnownSshHost('a.example:22'))?.fingerprint).toBe('SHA256:a');
    expect((await AccountStorage.getKnownSshHost('a.example:2222'))?.fingerprint).toBe('SHA256:b');
    await expect(AccountStorage.getKnownSshHost('b.example:22')).resolves.toBeNull();
  });

  it('treats a corrupted pin store as empty instead of throwing', async () => {
    await AsyncStorage.setItem('@gitnotes:ssh_known_hosts', '{not json');

    await expect(AccountStorage.getKnownSshHost(SERVER)).resolves.toBeNull();
    await AccountStorage.setKnownSshHost(SERVER, { fingerprint: 'SHA256:a', keyType: 'ssh-ed25519' });
    await expect(AccountStorage.getKnownSshHost(SERVER)).resolves.toMatchObject({ fingerprint: 'SHA256:a' });
  });

  it('never keeps a private key in AsyncStorage', async () => {
    await AccountStorage.setKnownSshHost(SERVER, { fingerprint: 'SHA256:a', keyType: 'ssh-ed25519' });
    await AccountStorage.setServerSshKey(SERVER, key);

    const stored = await AsyncStorage.getAllKeys();
    const values = await Promise.all(stored.map((k) => AsyncStorage.getItem(k)));
    expect(values.join('\n')).not.toContain('PRIV');
    expect(values.join('\n')).not.toContain('pw');
  });
});

describe('per-server SSH keys', () => {
  it('round-trips the key, passphrase and login', async () => {
    await AccountStorage.setServerSshKey(SERVER, key);

    await expect(AccountStorage.getServerSshKey(SERVER)).resolves.toEqual(key);
  });

  it('round-trips a key without a passphrase', async () => {
    await AccountStorage.setServerSshKey(SERVER, { ...key, passphrase: null });

    await expect(AccountStorage.getServerSshKey(SERVER)).resolves.toMatchObject({ passphrase: null });
  });

  it('returns null for a server with no stored key', async () => {
    await expect(AccountStorage.getServerSshKey(SERVER)).resolves.toBeNull();
  });

  it('keeps one host on two ports as two separate keys', async () => {
    await AccountStorage.setServerSshKey('git.example.com:22', key);
    await AccountStorage.setServerSshKey('git.example.com:2222', { ...key, privateKey: 'OTHER' });

    expect((await AccountStorage.getServerSshKey('git.example.com:22'))?.privateKey).toBe('PRIV');
    expect((await AccountStorage.getServerSshKey('git.example.com:2222'))?.privateKey).toBe('OTHER');
  });

  it('deletes every part of the key, including the passphrase', async () => {
    await AccountStorage.setServerSshKey(SERVER, key);

    await AccountStorage.deleteServerSshKey(SERVER);

    await expect(AccountStorage.getServerSshKey(SERVER)).resolves.toBeNull();
    expect(await SecureStore.getItemAsync('gitnotes_ssh_server_meta_git.example.com_22')).toBeNull();
    expect(await SecureStore.getItemAsync('gitnotes_ssh_server_private_git.example.com_22')).toBeNull();
  });

  it('does not touch a different server when deleting', async () => {
    await AccountStorage.setServerSshKey('git.example.com:22', key);
    await AccountStorage.setServerSshKey('git.example.com:2222', key);

    await AccountStorage.deleteServerSshKey('git.example.com:22');

    await expect(AccountStorage.getServerSshKey('git.example.com:2222')).resolves.not.toBeNull();
  });

  it('does not disturb host-connection SSH keys', async () => {
    await AccountStorage.setSshKey('host-1', { privateKey: 'HOSTPRIV', publicKey: 'HOSTPUB' });
    await AccountStorage.setServerSshKey(SERVER, key);
    await AccountStorage.deleteServerSshKey(SERVER);

    await expect(AccountStorage.getSshKey('host-1')).resolves.toEqual({ privateKey: 'HOSTPRIV', publicKey: 'HOSTPUB' });
    await AccountStorage.deleteSshKey('host-1');
  });
});

describe('AccountStorage host SSH port', () => {
  const HOST = 'account-1:forgejo:proxy';

  it('is null until set, then round-trips', async () => {
    expect(await AccountStorage.getHostSshPort(HOST)).toBeNull();
    await AccountStorage.setHostSshPort(HOST, 2222);
    expect(await AccountStorage.getHostSshPort(HOST)).toBe(2222);
  });

  it('clears on null or the default port', async () => {
    await AccountStorage.setHostSshPort(HOST, 2222);
    await AccountStorage.setHostSshPort(HOST, 22);
    expect(await AccountStorage.getHostSshPort(HOST)).toBeNull();
  });

  it.each([0, 65536, 1.5, -1])('rejects %p', async (port) => {
    await expect(AccountStorage.setHostSshPort(HOST, port)).rejects.toThrow('SSH port');
  });
});
