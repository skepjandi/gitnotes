import { GitHubService } from '../GitHubService';
import { StorageService } from '../StorageService';

/**
 * Whether `repoPath` lives on GitHub. Repositories saved before providers were
 * recorded have none and are GitHub ones.
 */
export async function isGitHubRepository(repoPath: string): Promise<boolean> {
  const repos = await StorageService.getSavedRepositories();
  return (repos.find((repo) => repo.path === repoPath)?.provider ?? 'github') === 'github';
}

/**
 * Whether `repoPath` needs a GitHub login that the user does not have. GitLab,
 * Gitea, Forgejo and plain SSH repositories sync with their own credential, so
 * a missing GitHub login never blocks them.
 */
export async function lacksGitHubLogin(repoPath: string): Promise<boolean> {
  return (await isGitHubRepository(repoPath)) && !(await GitHubService.isAuthenticatedAsync());
}

/** Whether at least one saved repository can sync: a GitHub login, or a repository that needs none. */
export async function canSyncAnyRepository(): Promise<boolean> {
  if (await GitHubService.isAuthenticatedAsync()) return true;
  const repos = await StorageService.getSavedRepositories();
  return repos.some((repo) => (repo.provider ?? 'github') !== 'github');
}
