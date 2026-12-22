/**
 * repoStore.addSshRepository: arbitrary-host SSH repositories.
 *
 * Verifies the add flow's ordering and rollback: the key is validated before
 * anything is persisted, a failed clone leaves no repo row, no orphaned
 * private key and no half-cloned directory, and removing the last repository
 * on a server deletes that server's stored key.
 */

jest.mock('@/services/GitService', () => ({
  GitService: { addRepository: jest.fn() },
}));

jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: {
    cloneExclusive: jest.fn(),
    removeRepo: jest.fn(),
    getCurrentBranch: jest.fn(),
  },
}));

jest.mock('@/services/git/activeBranchStore', () => ({
  initializeForRepo: jest.fn(),
  removeForRepo: jest.fn(),
}));

jest.mock('@/services/StorageService', () => ({
  StorageService: {
    getSavedRepositories: jest.fn(),
    saveRepositories: jest.fn(),
    addRepository: jest.fn(),
    removeRepository: jest.fn(),
    purgeRepoData: jest.fn(),
  },
}));

jest.mock('@/services/git/activeHost', () => ({ getActiveGitHost: jest.fn() }));

jest.mock('@/stores/noteStore', () => ({
  useNoteStore: { getState: jest.fn(() => ({ refreshNotes: jest.fn() })) },
}));
jest.mock('@/stores/canvasStore', () => ({
  useCanvasStore: { getState: jest.fn(() => ({ refreshCanvases: jest.fn() })) },
}));
jest.mock('@/stores/todoStore', () => ({
  useTodoStore: { getState: jest.fn(() => ({ refreshTodos: jest.fn() })) },
}));
jest.mock('@/stores/aiStore', () => ({
  useAIStore: {
    getState: jest.fn(() => ({ chatRepoOwner: null, chatRepoName: null, setChatRepo: jest.fn() })),
  },
}));

jest.mock('@/services/TemplateRepoPreferenceService', () => ({
  TemplateRepoPreferenceService: { get: jest.fn(), clear: jest.fn() },
}));
jest.mock('@/services/LastUsedRepoService', () => ({
  LastUsedRepoService: { get: jest.fn(), clear: jest.fn() },
}));
jest.mock('@/services/TemplateMarkdownService', () => ({
  serializeTemplate: jest.fn(),
  templateSlug: jest.fn(),
}));

jest.mock('@/services/ReferralService', () => ({
  ReferralService: { setFirstRepoPending: jest.fn(), onFirstRepoCloneSuccess: jest.fn() },
}));
jest.mock('@/services/RewardEntitlementService', () => ({
  RewardEntitlementService: { resetMemory: jest.fn() },
}));

jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getHostConnection: jest.fn(),
    getHostToken: jest.fn(),
    getServerSshKey: jest.fn(),
    setServerSshKey: jest.fn(),
    deleteServerSshKey: jest.fn(),
  },
}));

jest.mock('@/services/git/engine/GitEngine', () => ({
  setCredential: jest.fn(),
  importSshKey: jest.fn(),
}));

import { AccountStorage } from '@/services/AccountStorage';
import { StorageService } from '@/services/StorageService';
import { GitFsService } from '@/services/git/GitFsService';
import { initializeForRepo } from '@/services/git/activeBranchStore';
import * as GitEngine from '@/services/git/engine/GitEngine';
import { SshHostKeyError } from '@/services/git/sshRemote';
import { ReferralService } from '@/services/ReferralService';
import { useRepoStore } from '@/stores/repoStore';
import { useAIStore } from '@/stores/aiStore';
import { useNoteStore } from '@/stores/noteStore';
import { useCanvasStore } from '@/stores/canvasStore';
import { useTodoStore } from '@/stores/todoStore';
import type { GitRepository } from '@/services/GitService';

const URL = 'git@git.example.com:me/notes.git';
const PATH = 'git.example.com/me-notes';
const imported = { privateKey: 'NORMALISED-PRIV', publicKey: 'ssh-ed25519 AAAA', keyType: 'ssh-ed25519', fingerprint: 'SHA256:k' };

function sshRepo(overrides: Partial<GitRepository> = {}): GitRepository {
  return {
    id: 'ssh:1',
    name: 'me-notes',
    path: PATH,
    full_name: PATH,
    provider: 'ssh',
    remoteUrl: URL,
    ...overrides,
  };
}

describe('repoStore.addSshRepository', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);
    jest.mocked(GitEngine.importSshKey).mockResolvedValue(imported);
    jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(null);
    jest.mocked(GitFsService.cloneExclusive).mockResolvedValue(undefined);
    jest.mocked(GitFsService.removeRepo).mockResolvedValue(undefined);
    jest.mocked(GitFsService.getCurrentBranch).mockResolvedValue('trunk');
    useRepoStore.setState({ repositories: [], isLoading: false });
  });

  it('stores the normalised key under the server, saves an ssh repo and clones it', async () => {
    const repo = await useRepoStore
      .getState()
      .addSshRepository({ remoteUrl: URL, privateKey: 'RAW-PRIV', passphrase: 'pw' });

    expect(GitEngine.importSshKey).toHaveBeenCalledWith('RAW-PRIV', 'pw');
    expect(AccountStorage.setServerSshKey).toHaveBeenCalledWith('git.example.com:22', {
      privateKey: 'NORMALISED-PRIV',
      publicKey: 'ssh-ed25519 AAAA',
      passphrase: 'pw',
      username: 'git',
    });
    expect(StorageService.addRepository).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'ssh', path: PATH, remoteUrl: URL, full_name: PATH }),
    );
    expect(GitFsService.cloneExclusive).toHaveBeenCalledWith(
      expect.objectContaining({ repoPath: PATH, provider: 'ssh', repoId: repo.id }),
    );
    expect(repo.provider).toBe('ssh');
    expect(repo.hostId).toBeUndefined();
  });

  it("records the remote's real default branch instead of assuming main", async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValueOnce([]);
    const saved: GitRepository[] = [];
    jest.mocked(StorageService.getSavedRepositories).mockImplementation(async () => saved.slice());
    jest.mocked(StorageService.addRepository).mockImplementation(async (repo) => {
      saved.push(repo);
    });
    jest.mocked(StorageService.saveRepositories).mockImplementation(async (repos) => {
      saved.splice(0, saved.length, ...repos);
    });

    const repo = await useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' });

    expect(repo.branch).toBe('trunk');
    expect(saved[0].branch).toBe('trunk');
    expect(initializeForRepo).toHaveBeenCalledWith(expect.objectContaining({ branch: 'trunk' }));
  });

  it('does not store a null passphrase as an empty string', async () => {
    await useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K', passphrase: '' });

    expect(AccountStorage.setServerSshKey).toHaveBeenCalledWith(
      'git.example.com:22',
      expect.objectContaining({ passphrase: null }),
    );
  });

  it('uses the login from the URL for the stored key', async () => {
    await useRepoStore
      .getState()
      .addSshRepository({ remoteUrl: 'ssh://deploy@git.example.com:2222/me/notes.git', privateKey: 'K' });

    expect(AccountStorage.setServerSshKey).toHaveBeenCalledWith(
      'git.example.com:2222',
      expect.objectContaining({ username: 'deploy' }),
    );
  });

  it.each(['https://github.com/me/notes.git', 'me/notes', '', '   '])(
    'rejects %p before touching any key or storage',
    async (remoteUrl) => {
      await expect(useRepoStore.getState().addSshRepository({ remoteUrl, privateKey: 'K' })).rejects.toThrow(
        'Enter an SSH URL',
      );

      expect(GitEngine.importSshKey).not.toHaveBeenCalled();
      expect(AccountStorage.setServerSshKey).not.toHaveBeenCalled();
      expect(StorageService.addRepository).not.toHaveBeenCalled();
    },
  );

  it('rejects a repository that is already added without touching its stored key', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([sshRepo()]);

    await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toThrow(
      'already been added',
    );

    expect(AccountStorage.setServerSshKey).not.toHaveBeenCalled();
    expect(GitFsService.cloneExclusive).not.toHaveBeenCalled();
  });

  it('persists nothing when the key cannot be imported', async () => {
    jest.mocked(GitEngine.importSshKey).mockRejectedValue(new Error('GITNOTES_SSH_KEY passphrase_required'));

    await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toThrow(
      'passphrase_required',
    );

    expect(AccountStorage.setServerSshKey).not.toHaveBeenCalled();
    expect(StorageService.addRepository).not.toHaveBeenCalled();
    expect(ReferralService.setFirstRepoPending).not.toHaveBeenCalled();
  });

  describe('when the clone fails', () => {
    it('rolls back the repo row, the half-cloned directory and the new key', async () => {
      jest.mocked(GitFsService.cloneExclusive).mockRejectedValue(new Error('Permission denied (publickey)'));

      await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toThrow(
        'Clone failed: Permission denied (publickey)',
      );

      expect(StorageService.removeRepository).toHaveBeenCalledWith(PATH, 'ssh');
      expect(GitFsService.removeRepo).toHaveBeenCalledWith({ repoPath: PATH });
      expect(AccountStorage.deleteServerSshKey).toHaveBeenCalledWith('git.example.com:22');
      expect(initializeForRepo).not.toHaveBeenCalled();
      expect(ReferralService.onFirstRepoCloneSuccess).not.toHaveBeenCalled();
    });

    it('explains a refused SSH login in the surfaced error', async () => {
      jest
        .mocked(GitFsService.cloneExclusive)
        .mockRejectedValue(new Error('git error: remote rejected authentication: Failed getting response'));

      const error = await useRepoStore
        .getState()
        .addSshRepository({ remoteUrl: URL, privateKey: 'K' })
        .catch((e: Error) => e);

      expect((error as Error).message).toContain('Clone failed: git error: remote rejected authentication');
      expect((error as Error).message).toContain('SSH / GPG Keys');
      expect((error as Error).message).toContain('passphrase');
    });

    it('restores the key another repository on the same server was already using', async () => {
      const existing = { privateKey: 'EXISTING', publicKey: 'PUB', passphrase: null, username: 'git' };
      jest.mocked(AccountStorage.getServerSshKey).mockResolvedValue(existing);
      jest.mocked(GitFsService.cloneExclusive).mockRejectedValue(new Error('boom'));

      await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toThrow();

      expect(AccountStorage.deleteServerSshKey).not.toHaveBeenCalled();
      expect(AccountStorage.setServerSshKey).toHaveBeenLastCalledWith('git.example.com:22', existing);
    });

    it('rethrows a declined host key as SshHostKeyError rather than a generic clone failure', async () => {
      const refusal = new SshHostKeyError({
        kind: 'unknown',
        host: 'git.example.com:22',
        keyType: 'ssh-ed25519',
        fingerprint: 'SHA256:x',
        expected: null,
      });
      jest.mocked(GitFsService.cloneExclusive).mockRejectedValue(refusal);

      await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toBe(
        refusal,
      );
      expect(StorageService.removeRepository).toHaveBeenCalledWith(PATH, 'ssh');
    });

    it('does not report the first-repo referral as complete', async () => {
      jest.mocked(GitFsService.cloneExclusive).mockRejectedValue(new Error('boom'));

      await expect(useRepoStore.getState().addSshRepository({ remoteUrl: URL, privateKey: 'K' })).rejects.toThrow();

      expect(ReferralService.setFirstRepoPending).toHaveBeenCalledTimes(1);
      expect(ReferralService.onFirstRepoCloneSuccess).not.toHaveBeenCalled();
    });
  });
});

describe('repoStore.removeRepository for SSH repositories', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    jest.mocked(useAIStore.getState).mockReturnValue({
      chatRepoOwner: null,
      chatRepoName: null,
      setChatRepo: jest.fn(),
    } as unknown as ReturnType<typeof useAIStore.getState>);
    jest.mocked(useNoteStore.getState).mockReturnValue({ refreshNotes: jest.fn() } as unknown as ReturnType<typeof useNoteStore.getState>);
    jest.mocked(useCanvasStore.getState).mockReturnValue({ refreshCanvases: jest.fn() } as unknown as ReturnType<typeof useCanvasStore.getState>);
    jest.mocked(useTodoStore.getState).mockReturnValue({ refreshTodos: jest.fn() } as unknown as ReturnType<typeof useTodoStore.getState>);
    jest.mocked(GitFsService.removeRepo).mockResolvedValue(undefined);
    jest.mocked(StorageService.purgeRepoData).mockResolvedValue(undefined);
  });

  it('deletes the server key with the last repository on that server', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([sshRepo()]);
    jest.mocked(StorageService.removeRepository).mockImplementation(async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);
    });

    await useRepoStore.getState().removeRepository(PATH, 'ssh');

    expect(AccountStorage.deleteServerSshKey).toHaveBeenCalledWith('git.example.com:22');
  });

  it('keeps the server key while another repository on the same server remains', async () => {
    const other = sshRepo({ id: 'ssh:2', path: 'git.example.com/me-other', remoteUrl: 'git@git.example.com:me/other.git' });
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([sshRepo(), other]);
    jest.mocked(StorageService.removeRepository).mockImplementation(async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([other]);
    });

    await useRepoStore.getState().removeRepository(PATH, 'ssh');

    expect(AccountStorage.deleteServerSshKey).not.toHaveBeenCalled();
  });

  it('deletes the key of a server on another port independently', async () => {
    const otherPort = sshRepo({
      id: 'ssh:2',
      path: 'git.example.com_2222/me-notes',
      remoteUrl: 'ssh://git@git.example.com:2222/me/notes.git',
    });
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([sshRepo(), otherPort]);
    jest.mocked(StorageService.removeRepository).mockImplementation(async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([otherPort]);
    });

    await useRepoStore.getState().removeRepository(PATH, 'ssh');

    expect(AccountStorage.deleteServerSshKey).toHaveBeenCalledWith('git.example.com:22');
  });

  it('never touches server keys when removing a hosted repository', async () => {
    const hosted: GitRepository = { id: 'github:1', name: 'r', path: 'me/r', provider: 'github', hostId: 'h' };
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([hosted]);

    await useRepoStore.getState().removeRepository('me/r', 'github');

    expect(AccountStorage.deleteServerSshKey).not.toHaveBeenCalled();
  });
});
