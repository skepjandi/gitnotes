import { StorageService } from '../StorageService';

/**
 * Whether `repoPath` is an arbitrary-host SSH repository. These authenticate
 * with their stored key, never a GitHub credential, so GitHub-auth gates must
 * not block them.
 */
export async function isSshRepository(repoPath: string): Promise<boolean> {
  const repos = await StorageService.getSavedRepositories();
  return repos.some((repo) => repo.path === repoPath && repo.provider === 'ssh');
}

/** Whether any saved repository is an arbitrary-host SSH repository. */
export async function hasSshRepository(): Promise<boolean> {
  const repos = await StorageService.getSavedRepositories();
  return repos.some((repo) => repo.provider === 'ssh');
}
