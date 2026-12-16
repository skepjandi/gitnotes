import { Linking } from 'react-native';
import { getGitHostService } from './gitHostFactory';

export type PullRequestState = 'open' | 'closed' | 'merged';
export type IssueState = 'open' | 'closed';

export interface PullRequest {
  id: string;
  number: number;
  title: string;
  state: PullRequestState;
  author: string;
  createdAt: string;
  updatedAt: string;
  webUrl: string;
  draft?: boolean;
}

export interface GitHostIssue {
  id: string;
  number: number;
  title: string;
  state: IssueState;
  author: string;
  createdAt: string;
  updatedAt: string;
  webUrl: string;
  labels: string[];
}

export type HostResult<T> =
  | { ok: true; data: T }
  | { ok: false; kind: 'permission' | 'network' | 'auth' | 'unknown'; message: string };

interface RepositoryRef {
  provider?: string;
  full_name?: string;
  path?: string;
  remoteUrl?: string;
}

function repositoryPath(repo: RepositoryRef): { owner: string; name: string } | null {
  const fullName = (repo.full_name ?? repo.path)?.trim();
  if (fullName) {
    const [owner, name] = fullName.split('/');
    if (owner && name && !name.includes('/')) return { owner, name };
  }

  const remoteUrl = repo.remoteUrl?.trim().replace(/\.git$/, '');
  if (!remoteUrl) return null;
  const match = remoteUrl.match(/(?:https?:\/\/[^/]+|git@[^:]+:)([^/]+)\/([^/]+)$/);
  return match ? { owner: match[1], name: match[2] } : null;
}

function errorResult(error: unknown): { ok: false; kind: 'permission' | 'network' | 'auth' | 'unknown'; message: string } {
  const status = typeof error === 'object' && error !== null && 'status' in error
    ? (error.status as number | undefined)
    : undefined;
  const message = error instanceof Error ? error.message : String(error);
  const isNetworkError = error instanceof TypeError && /network|fetch|connection/i.test(message);
  return {
    ok: false,
    kind: status === 401 ? 'auth' : status === 403 ? 'permission' : isNetworkError ? 'network' : 'unknown',
    message,
  };
}

export const HostService = {
  list: async () => [],
  getPullRequests: async (): Promise<PullRequest[]> => [],
  getIssues: async (): Promise<GitHostIssue[]> => [],
  listPullRequests: async (
    repo: RepositoryRef,
    _accountId?: string,
    stateFilter: PullRequestState = 'open',
  ): Promise<HostResult<PullRequest[]>> => {
    if (repo.provider === 'ssh') return { ok: true, data: [] };
    const path = repositoryPath(repo);
    if (!path) return { ok: false, kind: 'unknown', message: 'Repository owner and name are unavailable.' };

    try {
      const data = await getGitHostService(repo.provider).listPullRequests(
        path.owner,
        path.name,
        stateFilter === 'open' ? 'open' : 'closed',
      );
      return { ok: true, data: data as unknown as PullRequest[] };
    } catch (error) {
      return errorResult(error);
    }
  },
  listIssues: async (
    repo: RepositoryRef,
    _accountId?: string,
    stateFilter: IssueState = 'open',
  ): Promise<HostResult<GitHostIssue[]>> => {
    if (repo.provider === 'ssh') return { ok: true, data: [] };
    const path = repositoryPath(repo);
    if (!path) return { ok: false, kind: 'unknown', message: 'Repository owner and name are unavailable.' };

    try {
      const data = await getGitHostService(repo.provider).listIssues(path.owner, path.name, stateFilter);
      return { ok: true, data: data as unknown as GitHostIssue[] };
    } catch (error) {
      return errorResult(error);
    }
  },
  openUrl: (url: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    void Linking.openURL(url).catch(() => {
      /* noop */
    });
  },
};
