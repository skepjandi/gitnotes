jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getServerSshKey: jest.fn(),
    getKnownSshHost: jest.fn(),
    getHostUseSsh: jest.fn(),
    getSshKey: jest.fn(),
  },
}));

import { AccountStorage } from '@/services/AccountStorage';
import { sshCredentialForRepo } from '@/services/git/sshCredentials';

const storedKey = { privateKey: 'PRIV', publicKey: 'PUB', passphrase: 'secret', username: 'deploy' };

describe('sshCredentialForRepo', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(AccountStorage.getKnownSshHost).mockResolvedValue(null);
  });

  describe('arbitrary-host SSH repositories', () => {
    const repo = { provider: 'ssh' as const };

    it('uses the key stored for the server and the pinned host key', async () => {
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(storedKey);
      jest.mocked(AccountStorage.getKnownSshHost).mockResolvedValue({
        fingerprint: 'SHA256:pinned',
        keyType: 'ssh-ed25519',
        pinnedAt: 1,
      });

      const credential = await sshCredentialForRepo(repo, 'git@git.example.com:me/notes.git');

      expect(AccountStorage.getServerSshKey).toHaveBeenCalledWith('git.example.com:22');
      expect(AccountStorage.getKnownSshHost).toHaveBeenCalledWith('git.example.com:22');
      expect(credential).toEqual({
        kind: 'SSH',
        username: 'git',
        privateKey: 'PRIV',
        publicKey: 'PUB',
        passphrase: 'secret',
        hostKeySha256: 'SHA256:pinned',
      });
    });

    it('sends no pin before the server has been trusted, so the engine reports the key it saw', async () => {
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(storedKey);

      const credential = await sshCredentialForRepo(repo, 'git@git.example.com:me/notes.git');

      expect(credential?.hostKeySha256).toBeNull();
    });

    it('looks up the key by host and port, not host alone', async () => {
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(storedKey);

      await sshCredentialForRepo(repo, 'ssh://git@git.example.com:2222/me/notes.git');

      expect(AccountStorage.getServerSshKey).toHaveBeenCalledWith('git.example.com:2222');
    });

    it('falls back to the stored login when the URL names no user', async () => {
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(storedKey);

      const credential = await sshCredentialForRepo(repo, 'ssh://git.example.com/me/notes.git');

      expect(credential?.username).toBe('deploy');
    });

    it('returns null when no key is stored for the server', async () => {
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(null);

      await expect(sshCredentialForRepo(repo, 'git@git.example.com:me/notes.git')).resolves.toBeNull();
    });
  });

  describe('hosted-provider repositories', () => {
    const repo = { provider: 'github' as const, hostId: 'host-1' };

    it('uses the host connection key when SSH is enabled for the host', async () => {
      jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(true);
      jest.mocked(AccountStorage.getSshKey).mockResolvedValue({ privateKey: 'HPRIV', publicKey: 'HPUB' });

      const credential = await sshCredentialForRepo(repo, 'git@github.com:o/r.git');

      expect(credential).toMatchObject({
        kind: 'SSH',
        username: 'git',
        privateKey: 'HPRIV',
        publicKey: 'HPUB',
        passphrase: null,
      });
      expect(AccountStorage.getServerSshKey).not.toHaveBeenCalled();
    });

    it('returns null when SSH is not enabled for the host', async () => {
      jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(false);

      await expect(sshCredentialForRepo(repo, 'git@github.com:o/r.git')).resolves.toBeNull();
    });

    it('returns null when SSH is enabled but the host has no generated key', async () => {
      jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(true);
      jest.mocked(AccountStorage.getSshKey).mockResolvedValue(null);

      await expect(sshCredentialForRepo(repo, 'git@github.com:o/r.git')).resolves.toBeNull();
    });

    it('returns null for an HTTPS remote even when SSH is enabled', async () => {
      jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(true);
      jest.mocked(AccountStorage.getSshKey).mockResolvedValue({ privateKey: 'HPRIV', publicKey: 'HPUB' });

      await expect(sshCredentialForRepo(repo, 'https://github.com/o/r.git')).resolves.toBeNull();
    });
  });

  it.each([
    ['no repository', undefined, 'git@h:o/r.git'],
    ['no remote URL', { provider: 'ssh' as const }, null],
    ['an empty remote URL', { provider: 'ssh' as const }, ''],
    ['an HTTPS remote', { provider: 'ssh' as const }, 'https://h/o/r.git'],
  ])('returns null for %s', async (_label, repo, url) => {
    await expect(sshCredentialForRepo(repo, url)).resolves.toBeNull();
    expect(AccountStorage.getServerSshKey).not.toHaveBeenCalled();
  });
});
