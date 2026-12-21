import { importRepoAtAdd } from '@/services/RepoImportService';
import { AccountStorage } from '@/services/AccountStorage';
import { StorageService } from '@/services/StorageService';
import { GitFsService } from '@/services/git/GitFsService';
import { resolveBranch } from '@/services/git/branchResolver';

jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getActiveHostConnection: jest.fn(),
    getHostConnection: jest.fn(),
    getHostToken: jest.fn(),
    getHostUseSsh: jest.fn(),
    getHostSshPort: jest.fn(),
    getSshKey: jest.fn(),
  },
}));
jest.mock('@/services/AuthService', () => ({ AuthService: { getToken: jest.fn() } }));
jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn(), getAllNotes: jest.fn(), saveAllNotes: jest.fn() },
}));
jest.mock('@/services/git/GitFsService', () => {
  const actual = jest.requireActual('@/services/git/GitFsService');
  return {
    ...actual,
    GitFsService: {
      isCloned: jest.fn(),
      cloneExclusive: jest.fn(),
      getCommitOid: jest.fn(),
    },
  };
});
jest.mock('@/services/git/branchResolver', () => ({ resolveBranch: jest.fn() }));
jest.mock('@/services/git/engine/GitEngine', () => ({ setCredential: jest.fn() }));
jest.mock('@/services/RepoPullService', () => ({
  pullFromSingleRepo: jest.fn().mockResolvedValue({ repos: 1, notes: 0, canvases: 0, todos: 0, templates: 0 }),
}));

const HOST_ID = 'account-1:forgejo:proxy';

describe('importRepoAtAdd on a self-hosted Forgejo behind a proxy', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([
      { id: 'forgejo:1', path: 'alice/notes', name: 'notes', provider: 'forgejo', hostId: HOST_ID, branch: 'main' },
    ]);
    jest.mocked(resolveBranch).mockResolvedValue('main');
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(null);
    jest.mocked(AccountStorage.getHostConnection).mockResolvedValue({
      id: HOST_ID,
      accountId: 'account-1',
      provider: 'forgejo',
      instanceBaseUrl: 'https://proxy.example.com:8443/api/v1',
      hostLogin: 'alice',
      hostUserId: 1,
      name: 'Forgejo',
      email: null,
      avatarUrl: null,
      addedAt: 1,
    });
    jest.mocked(AccountStorage.getHostToken).mockResolvedValue('token');
    jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(true);
    jest.mocked(AccountStorage.getHostSshPort).mockResolvedValue(2222);
    jest.mocked(AccountStorage.getSshKey).mockResolvedValue({ privateKey: 'PRIV', publicKey: 'PUB' });
    jest.mocked(GitFsService.isCloned).mockResolvedValue(false);
    jest.mocked(GitFsService.cloneExclusive).mockResolvedValue(undefined);
    jest.mocked(GitFsService.getCommitOid).mockResolvedValue('abc');
  });

  it('clones over the configured SSH port, not the web port', async () => {
    await importRepoAtAdd('alice/notes', 'notes');

    expect(GitFsService.cloneExclusive).toHaveBeenCalledWith(
      expect.objectContaining({ remoteUrlOverride: 'ssh://git@proxy.example.com:2222/alice/notes.git' }),
    );
  });

  it('defaults to port 22 when none is configured', async () => {
    jest.mocked(AccountStorage.getHostSshPort).mockResolvedValue(null);

    await importRepoAtAdd('alice/notes', 'notes');

    expect(GitFsService.cloneExclusive).toHaveBeenCalledWith(
      expect.objectContaining({ remoteUrlOverride: 'ssh://git@proxy.example.com/alice/notes.git' }),
    );
  });

  it('explains an SSH connect timeout instead of showing only the raw libgit2 error', async () => {
    jest
      .mocked(GitFsService.cloneExclusive)
      .mockRejectedValue(new Error('failed to connect to proxy.example.com: Connection timed out'));

    const result = await importRepoAtAdd('alice/notes', 'notes');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain('Connection timed out');
      expect(result.error).toContain('SSH uses its own port');
      expect(result.error).toContain('Settings under this host');
    }
  });

  it('explains an HTTPS connect timeout with VPN/proxy guidance', async () => {
    jest.mocked(AccountStorage.getHostUseSsh).mockResolvedValue(false);
    jest
      .mocked(GitFsService.cloneExclusive)
      .mockRejectedValue(new Error('failed to connect to proxy.example.com: Connection timed out'));

    const result = await importRepoAtAdd('alice/notes', 'notes');

    expect(GitFsService.cloneExclusive).toHaveBeenCalledWith(
      expect.objectContaining({ remoteUrlOverride: undefined }),
    );
    expect(!result.ok && result.error).toContain('VPN or proxy');
  });
});
