jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn() },
}));
jest.mock('@/services/GitHubService', () => ({
  GitHubService: { isAuthenticatedAsync: jest.fn() },
}));

import { GitHubService } from '@/services/GitHubService';
import type { GitRepository } from '@/services/GitService';
import { StorageService } from '@/services/StorageService';
import { canSyncAnyRepository, lacksGitHubLogin } from '@/services/git/repoAuth';

const github: GitRepository = { id: '1', name: 'r', path: 'octo/r', provider: 'github' };
const legacy: GitRepository = { id: '2', name: 'old', path: 'octo/old' };
const others: GitRepository[] = (['gitlab', 'gitea', 'forgejo', 'ssh'] as const).map((provider) => ({
  id: provider,
  name: provider,
  path: `me/${provider}`,
  provider,
}));

const setUp = (repos: GitRepository[], signedIn: boolean) => {
  jest.mocked(StorageService.getSavedRepositories).mockResolvedValue(repos);
  jest.mocked(GitHubService.isAuthenticatedAsync).mockResolvedValue(signedIn);
};

describe('lacksGitHubLogin', () => {
  it.each(others.map((repo) => [repo.provider, repo.path]))('never blocks a %s repository', async (_provider, path) => {
    setUp([github, ...others], false);

    await expect(lacksGitHubLogin(path)).resolves.toBe(false);
  });

  it.each(['octo/r', 'octo/old', 'octo/not-saved'])('blocks %s only without a GitHub login', async (path) => {
    setUp([github, legacy], false);
    await expect(lacksGitHubLogin(path)).resolves.toBe(true);

    setUp([github, legacy], true);
    await expect(lacksGitHubLogin(path)).resolves.toBe(false);
  });
});

describe('canSyncAnyRepository', () => {
  it.each(others)('is true with only a $provider repository', async (repo) => {
    setUp([repo], false);

    await expect(canSyncAnyRepository()).resolves.toBe(true);
  });

  it('is false with only GitHub repositories and no login', async () => {
    setUp([github, legacy], false);

    await expect(canSyncAnyRepository()).resolves.toBe(false);
  });
});
