import { GitFsService, remoteUrlForHost } from '@/services/git/GitFsService';
import { parseSshUrl } from '@/services/git/sshRemote';
import { autoMergeCrdtConflicts } from '@/services/git/conflictResolution';
import { StorageService } from '@/services/StorageService';
import { AccountStorage } from '@/services/AccountStorage';
import * as GitEngine from '@/services/git/engine/GitEngine';
import * as KeepAwake from 'expo-keep-awake';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
}));

jest.mock('@/services/git/engine/GitEngine', () => ({
  clone: jest.fn(),
  repoInfo: jest.fn(),
  fetch: jest.fn(),
  pull: jest.fn(),
}));

jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(),
  deactivateKeepAwake: jest.fn(),
}));

jest.mock('@/services/git/gitFs', () => ({
  makeGitFs: jest.fn(() => ({ promises: { readFile: jest.fn() } })),
}));

jest.mock('@/services/git/lfs', () => ({
  LfsService: { scanRepo: jest.fn().mockResolvedValue(undefined) },
}));

jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn() },
}));

jest.mock('@/services/git/conflictResolution', () => ({
  autoMergeCrdtConflicts: jest.fn(),
}));

describe('GitFsService.clone screen-awake lifecycle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(KeepAwake.activateKeepAwakeAsync).mockResolvedValue(undefined);
    jest.mocked(KeepAwake.deactivateKeepAwake).mockResolvedValue(undefined);
    (GitEngine.repoInfo as jest.Mock).mockResolvedValue({ currentBranch: 'main' });
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);
  });

  it('keeps the screen awake until a clone completes', async () => {
    const clone = GitEngine.clone as jest.MockedFunction<typeof GitEngine.clone>;
    clone.mockResolvedValue('');

    await GitFsService.clone({ repoPath: 'owner/repo', branch: 'main' });

    expect(KeepAwake.activateKeepAwakeAsync).toHaveBeenCalledWith(expect.any(String));
    expect(KeepAwake.deactivateKeepAwake).toHaveBeenCalledWith(
      jest.mocked(KeepAwake.activateKeepAwakeAsync).mock.calls[0][0],
    );
  });

  it('releases the screen-awake lock when a clone fails', async () => {
    const clone = GitEngine.clone as jest.MockedFunction<typeof GitEngine.clone>;
    clone.mockRejectedValue(new Error('clone failed'));

    await expect(GitFsService.clone({ repoPath: 'owner/repo', branch: 'main' })).rejects.toThrow('clone failed');

    expect(KeepAwake.deactivateKeepAwake).toHaveBeenCalledWith(
      jest.mocked(KeepAwake.activateKeepAwakeAsync).mock.calls[0][0],
    );
  });
});

describe('GitFsService.pullWithFastForward', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);
  });

  it('pulls remote changes through the native GitEngine bridge', async () => {
    const pull = GitEngine.pull as jest.MockedFunction<typeof GitEngine.pull>;
    pull.mockResolvedValue({ ok: true });

    const result = await GitFsService.pullWithFastForward({
      repoPath: 'owner/repo',
      branch: 'main',
      token: 'token',
      repoId: 'repo-id',
    });

    expect(result).toEqual({ ok: true });
    expect(pull).toHaveBeenCalledWith('file:///documents/GitNotes/owner/repo', 'origin', 'repo-id');
  });

  it('surfaces native pull conflicts instead of reporting success', async () => {
    const pull = GitEngine.pull as jest.MockedFunction<typeof GitEngine.pull>;
    pull.mockResolvedValue({ ok: false, error: 'merge conflict in notes/example.md' });

    const result = await GitFsService.pullWithFastForward({
      repoPath: 'owner/repo',
      branch: 'main',
      repoId: 'repo-id',
    });

    expect(result).toEqual({
      ok: false,
      reason: 'diverged',
      error: 'merge conflict in notes/example.md',
    });
  });

  it('tells uncommitted changes apart from a diverged branch', async () => {
    const error = 'uncommitted changes would be overwritten; fast-forward skipped';
    (GitEngine.pull as jest.Mock).mockResolvedValue({ ok: false, error });

    await expect(GitFsService.pullWithFastForward({ repoPath: 'owner/repo', branch: 'main' })).resolves.toEqual({
      ok: false,
      reason: 'uncommitted',
      error,
    });
  });

  it('tells a rejected sign-in apart from other failures', async () => {
    const error =
      "Call to function 'GitEngine.pull' has been rejected.\n→ Caused by: git error: server requires authentication that we do not support";
    (GitEngine.pull as jest.Mock).mockRejectedValue(new Error(error));

    await expect(GitFsService.pullWithFastForward({ repoPath: 'owner/repo', branch: 'main' })).resolves.toEqual({
      ok: false,
      reason: 'auth',
      error,
    });
  });

  describe('with CRDT merge enabled', () => {
    const savedRepo = { id: 'repo-id', path: 'owner/repo', name: 'repo', branch: 'main', crdtMergeEnabled: true };
    const pullOpts = { repoPath: 'owner/repo', branch: 'main', repoId: 'repo-id' };

    beforeEach(() => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([savedRepo]);
      (GitEngine.pull as jest.Mock).mockResolvedValue({ ok: false, error: 'merge of refs/remotes/origin/main produced 1 conflicts' });
    });

    it('reports success when the conflicts auto-merge', async () => {
      jest.mocked(autoMergeCrdtConflicts).mockResolvedValue(true);

      await expect(GitFsService.pullWithFastForward(pullOpts)).resolves.toEqual({ ok: true });
      expect(autoMergeCrdtConflicts).toHaveBeenCalledWith(savedRepo);
    });

    it('keeps reporting diverged when the auto-merge declines', async () => {
      jest.mocked(autoMergeCrdtConflicts).mockResolvedValue(false);

      await expect(GitFsService.pullWithFastForward(pullOpts)).resolves.toMatchObject({ ok: false, reason: 'diverged' });
    });

    it('does not auto-merge failures that are not conflicts', async () => {
      (GitEngine.pull as jest.Mock).mockResolvedValue({ ok: false, error: 'working tree has uncommitted changes' });

      await GitFsService.pullWithFastForward(pullOpts);

      expect(autoMergeCrdtConflicts).not.toHaveBeenCalled();
    });
  });
});

describe('GitFsService.getCurrentBranch', () => {
  it('reads the native repository HEAD branch', async () => {
    (GitEngine.repoInfo as jest.Mock).mockResolvedValue({ currentBranch: 'master' });

    await expect(GitFsService.getCurrentBranch({ repoPath: 'owner/repo' })).resolves.toBe('master');
    expect(GitEngine.repoInfo).toHaveBeenCalledWith('file:///documents/GitNotes/owner/repo');
  });
});

describe('GitFsService.fetch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes the absolute worktree path to the native GitEngine bridge', async () => {
    const fetch = GitEngine.fetch as jest.MockedFunction<typeof GitEngine.fetch>;
    fetch.mockResolvedValue(undefined);

    await GitFsService.fetch({
      repoPath: 'owner/repo',
      branch: 'main',
      token: 'token',
      repoId: 'repo-id',
    });

    expect(fetch).toHaveBeenCalledWith('file:///documents/GitNotes/owner/repo', 'origin', 'repo-id');
  });
});

describe('remoteUrlForHost', () => {
  describe('Gitea/Forgejo direct-root HTTPS (API base with /api/v1 suffix)', () => {
    it('strips /api/v1 suffix from instanceBaseUrl for direct-root clone URL', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: false,
        provider: 'gitea',
        instanceBaseUrl: 'http://localhost:3000/api/v1',
      });
      expect(url).toBe('http://localhost:3000/owner/repo.git');
      expect(url).not.toContain('/api/v1/');
    });

    it('handles instanceBaseUrl with trailing slash after /api/v1', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: false,
        provider: 'gitea',
        instanceBaseUrl: 'http://localhost:3000/api/v1/',
      });
      expect(url).toBe('http://localhost:3000/owner/repo.git');
      expect(url).not.toContain('/api/v1/');
    });

    it('handles https Gitea/Forgejo instance with /api/v1 base', () => {
      const url = remoteUrlForHost('myowner', 'myrepo', {
        useSsh: false,
        provider: 'gitea',
        instanceBaseUrl: 'https://gitea.example.com/api/v1',
      });
      expect(url).toBe('https://gitea.example.com/myowner/myrepo.git');
      expect(url).not.toContain('/api/v1/');
    });
  });

  describe('GitHub HTTPS (unchanged behavior — no /api/v1 handling)', () => {
    it('returns standard GitHub HTTPS URL', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: false,
        provider: 'github',
        instanceBaseUrl: null,
      });
      expect(url).toBe('https://github.com/owner/repo.git');
    });

    it('returns standard GitLab HTTPS URL', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: false,
        provider: 'gitlab',
        instanceBaseUrl: null,
      });
      expect(url).toBe('https://gitlab.com/owner/repo.git');
    });
  });

  describe('self-hosted Gitea/Forgejo SSH', () => {
    const ssh = (instanceBaseUrl: string, sshPort?: number | null) =>
      remoteUrlForHost('alice', 'notes', { useSsh: true, provider: 'forgejo', instanceBaseUrl, sshPort });

    it('drops /api/v1 so the host is not corrupted', () => {
      expect(ssh('https://git.example.com/api/v1')).toBe('ssh://git@git.example.com/alice/notes.git');
    });

    it('never reuses the web port or a sub-path prefix as the SSH endpoint', () => {
      expect(ssh('https://proxy.example.com:8443/forgejo/api/v1')).toBe('ssh://git@proxy.example.com/alice/notes.git');
      expect(ssh('http://100.64.0.5:3000/api/v1/')).toBe('ssh://git@100.64.0.5/alice/notes.git');
    });

    it('uses the configured SSH port', () => {
      expect(ssh('https://git.example.com/api/v1', 2222)).toBe('ssh://git@git.example.com:2222/alice/notes.git');
    });

    it.each([22, null, undefined, 0, 70000, 1.5])('treats SSH port %p as the default', (port) => {
      expect(ssh('https://git.example.com/api/v1', port as number | null | undefined)).toBe(
        'ssh://git@git.example.com/alice/notes.git',
      );
    });

    it('keeps IPv6 hosts bracketed', () => {
      expect(ssh('http://[fd00::1]:3000/api/v1', 2222)).toBe('ssh://git@[fd00::1]:2222/alice/notes.git');
    });

    it('produces a URL the SSH parser maps to the intended server and port', () => {
      const parsed = parseSshUrl(ssh('https://proxy.example.com:8443/api/v1', 2200));
      expect(parsed).toMatchObject({ user: 'git', host: 'proxy.example.com', port: 2200, path: '/alice/notes.git' });
    });
  });

  describe('SSH URLs (GitHub / GitLab keep the scp form)', () => {
    it('returns GitHub SSH URL', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: true,
        provider: 'github',
        instanceBaseUrl: null,
      });
      expect(url).toBe('git@github.com:owner/repo.git');
    });

    it('returns GitLab SSH URL', () => {
      const url = remoteUrlForHost('owner', 'repo', {
        useSsh: true,
        provider: 'gitlab',
        instanceBaseUrl: null,
      });
      expect(url).toBe('git@gitlab.com:owner/repo.git');
    });
  });
});

describe('GitFsService.clone remote selection', () => {
  const clone = GitEngine.clone as jest.MockedFunction<typeof GitEngine.clone>;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(KeepAwake.activateKeepAwakeAsync).mockResolvedValue(undefined);
    jest.mocked(KeepAwake.deactivateKeepAwake).mockResolvedValue(undefined);
    clone.mockResolvedValue('');
  });

  it('clones an SSH repository from its saved remote URL, matched by repo id', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([
      {
        id: 'ssh:1',
        name: 'notes',
        path: 'git.example.com/notes',
        provider: 'ssh',
        remoteUrl: 'git@git.example.com:me/notes.git',
      },
    ]);

    await GitFsService.clone({ repoPath: 'git.example.com/notes', branch: 'HEAD', repoId: 'ssh:1', provider: 'ssh' });

    expect(clone).toHaveBeenCalledWith('git@git.example.com:me/notes.git', expect.any(String), 'ssh:1');
  });

  it('finds a saved SSH repository by path when no repo id is supplied (re-clone paths)', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([
      {
        id: 'ssh:1',
        name: 'notes',
        path: 'git.example.com/notes',
        provider: 'ssh',
        remoteUrl: 'ssh://git@git.example.com:2222/me/notes.git',
      },
    ]);

    await GitFsService.clone({ repoPath: 'git.example.com/notes', branch: 'HEAD' });

    expect(clone).toHaveBeenCalledWith('ssh://git@git.example.com:2222/me/notes.git', expect.any(String), null);
  });

  it('keeps building the provider URL for a hosted repository that shares no path with an SSH one', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([
      {
        id: 'ssh:1',
        name: 'notes',
        path: 'git.example.com/notes',
        provider: 'ssh',
        remoteUrl: 'git@git.example.com:me/notes.git',
      },
    ]);

    await GitFsService.clone({ repoPath: 'owner/repo', branch: 'main', repoId: 'github:1', provider: 'github' });

    expect(clone).toHaveBeenCalledWith('https://github.com/owner/repo.git', expect.any(String), 'github:1');
  });
});

describe('GitFsService.clone on a connected self-hosted host with SSH enabled', () => {
  const clone = GitEngine.clone as jest.MockedFunction<typeof GitEngine.clone>;
  const HOST_ID = 'account-1:forgejo:proxy';
  const hostedRepo = {
    id: 'forgejo:1',
    name: 'notes',
    path: 'alice/notes',
    provider: 'forgejo' as const,
    hostId: HOST_ID,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(KeepAwake.activateKeepAwakeAsync).mockResolvedValue(undefined);
    jest.mocked(KeepAwake.deactivateKeepAwake).mockResolvedValue(undefined);
    clone.mockResolvedValue('');
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([hostedRepo]);
    jest.spyOn(AccountStorage, 'getHostUseSsh').mockResolvedValue(true);
    jest.spyOn(AccountStorage, 'getSshKey').mockResolvedValue({ privateKey: 'PRIV', publicKey: 'PUB' });
    jest.spyOn(AccountStorage, 'getHostSshPort').mockResolvedValue(2222);
    jest.spyOn(AccountStorage, 'getHostConnection').mockResolvedValue({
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
  });

  afterEach(() => jest.restoreAllMocks());

  it('uses the configured SSH endpoint for a lazy or recovery clone that supplies no URL', async () => {
    await GitFsService.clone({ repoPath: 'alice/notes', branch: 'main', repoId: 'forgejo:1', provider: 'forgejo' });

    expect(clone).toHaveBeenCalledWith(
      'ssh://git@proxy.example.com:2222/alice/notes.git',
      expect.any(String),
      'forgejo:1',
    );
  });

  it('clones over HTTPS when SSH is off for the host', async () => {
    jest.spyOn(AccountStorage, 'getHostUseSsh').mockResolvedValue(false);

    await GitFsService.clone({
      repoPath: 'alice/notes',
      branch: 'main',
      repoId: 'forgejo:1',
      provider: 'forgejo',
      instanceBaseUrl: 'https://proxy.example.com:8443/api/v1',
    });

    expect(clone).toHaveBeenCalledWith('https://proxy.example.com:8443/alice/notes.git', expect.any(String), 'forgejo:1');
  });

  it('clones over HTTPS when SSH is on but the host has no key', async () => {
    jest.spyOn(AccountStorage, 'getSshKey').mockResolvedValue(null);

    await GitFsService.clone({
      repoPath: 'alice/notes',
      branch: 'main',
      repoId: 'forgejo:1',
      provider: 'forgejo',
      instanceBaseUrl: 'https://proxy.example.com:8443/api/v1',
    });

    expect(clone).toHaveBeenCalledWith('https://proxy.example.com:8443/alice/notes.git', expect.any(String), 'forgejo:1');
  });
});
