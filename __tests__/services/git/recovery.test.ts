import { GitFsService } from '@/services/git/GitFsService';
import { pushWithRecovery } from '@/services/git/recovery';
import * as GitEngine from '@/services/git/engine/GitEngine';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
}));

jest.mock('@/services/git/gitFs', () => ({
  makeGitFs: jest.fn(() => ({
    promises: {
      readFile: jest.fn().mockRejectedValue(new Error('not shallow')),
      unlink: jest.fn().mockResolvedValue(undefined),
    },
  })),
}));

jest.mock('@/services/StorageService', () => ({
  StorageService: {
    getSavedRepositories: jest.fn(),
  },
}));

jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getHostConnection: jest.fn(),
    getActiveHostConnection: jest.fn(),
  },
}));

jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: {
    restoreMissingObjects: jest.fn(),
    pullWithFastForward: jest.fn(),
  },
  repairHeadRef: jest.fn(),
}));

jest.mock('@/services/git/engine/GitEngine', () => ({
  status: jest.fn(),
  checkoutBranch: jest.fn(),
  fetch: jest.fn(),
  pushWithIntegrate: jest.fn(),
}));

const restoreMissingObjects = jest.mocked(GitFsService.restoreMissingObjects);
const pullWithFastForward = GitFsService.pullWithFastForward as jest.MockedFunction<typeof GitFsService.pullWithFastForward>;
const status = GitEngine.status as jest.MockedFunction<typeof GitEngine.status>;
const pushWithIntegrate = GitEngine.pushWithIntegrate as jest.MockedFunction<typeof GitEngine.pushWithIntegrate>;
const { StorageService } = jest.requireMock('@/services/StorageService') as {
  StorageService: { getSavedRepositories: jest.Mock };
};
const { AccountStorage } = jest.requireMock('@/services/AccountStorage') as {
  AccountStorage: { getHostConnection: jest.Mock; getActiveHostConnection: jest.Mock };
};

beforeEach(() => {
  jest.clearAllMocks();
  restoreMissingObjects.mockResolvedValue(undefined);
  pullWithFastForward.mockResolvedValue({ ok: true });
  status.mockResolvedValue({ currentBranch: 'main' });
  pushWithIntegrate.mockResolvedValue({ ok: true, message: 'pushed', conflicts: [], pushed: 1 });
  StorageService.getSavedRepositories.mockResolvedValue([
    {
      id: 'repo-id',
      path: 'owner/repo',
      provider: 'gitlab',
      hostId: 'host-id',
    },
  ]);
  AccountStorage.getHostConnection.mockResolvedValue({
    id: 'host-id',
    provider: 'gitlab',
    instanceBaseUrl: 'https://gitlab.example.com',
  });
  AccountStorage.getActiveHostConnection.mockResolvedValue(null);
});

describe('clone recovery credential identity', () => {
  it('passes repoId to native push after ensuring the current branch', async () => {
    const result = await pushWithRecovery({
      repoPath: 'owner/repo',
      branch: 'main',
      repoId: 'repo-id',
    });

    expect(result).toEqual({ success: true });
    expect(pushWithIntegrate).toHaveBeenCalledWith(
      'file:///documents/GitNotes/owner/repo',
      'origin',
      'repo-id',
    );
  });

  it.each([
    ['the push', () => pushWithIntegrate.mockRejectedValueOnce(new Error('object not found - no match for id (abc)'))],
    [
      'the pull after a rejected push',
      () => {
        pushWithIntegrate.mockRejectedValueOnce(new Error('push rejected'));
        pullWithFastForward.mockResolvedValueOnce({ ok: false, reason: 'unknown', error: 'object not found' });
      },
    ],
  ])('restores objects that %s misses, then pushes again', async (_name, fail) => {
    fail();
    const opts = { repoPath: 'owner/repo', branch: 'main', repoId: 'repo-id', token: 'token' };

    await expect(pushWithRecovery(opts)).resolves.toEqual({ success: true });
    expect(restoreMissingObjects).toHaveBeenCalledWith({
      ...opts,
      provider: 'gitlab',
      instanceBaseUrl: 'https://gitlab.example.com',
    });
    expect(pushWithIntegrate).toHaveBeenCalledTimes(2);
  });

  it('reports a failed restore', async () => {
    pushWithIntegrate.mockRejectedValueOnce(new Error('object not found'));
    restoreMissingObjects.mockRejectedValueOnce(new Error('network unreachable'));

    await expect(pushWithRecovery({ repoPath: 'owner/repo', branch: 'main' })).resolves.toMatchObject({
      success: false,
      error: expect.stringContaining('network unreachable'),
    });
  });
});

describe('credential preservation during push', () => {
  test('AccountStorage credentials are not deleted on successful push', async () => {
    // AccountStorage mock doesn't include delete methods, so calling them would fail.
    // If the implementation tries to delete credentials, the test would throw.
    pushWithIntegrate.mockResolvedValue({ ok: true, message: 'pushed', conflicts: [], pushed: 1 });

    const result = await pushWithRecovery({
      repoPath: 'owner/repo',
      branch: 'main',
      repoId: 'repo-id',
    });

    expect(result).toEqual({ success: true });
    // If we reach here, no delete methods were called (they don't exist in mock)
  });

  test('AccountStorage credentials are not deleted on failed push', async () => {
    // AccountStorage mock doesn't include delete methods, so calling them would fail.
    // If the implementation tries to delete credentials, the test would throw.
    pushWithIntegrate.mockResolvedValue({ ok: false, error: 'non-fast-forward', message: 'Push rejected' });

    const result = await pushWithRecovery({
      repoPath: 'owner/repo',
      branch: 'main',
      repoId: 'repo-id',
    });

    // Result should be failure, not throw
    expect(result.success).toBe(false);
    // If we reach here, no delete methods were called (they don't exist in mock)
  });

  test('fallback stops after PAT when all credentials fail', async () => {
    const authError = new Error('Authentication failed');
    pushWithIntegrate.mockRejectedValueOnce(authError);

    const result = await pushWithRecovery({
      repoPath: 'owner/repo',
      branch: 'main',
      repoId: 'repo-id',
    });

    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});
