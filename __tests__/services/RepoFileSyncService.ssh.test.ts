jest.mock('@/services/GitHubService', () => ({
  GitHubService: {
    getRepoContents: jest.fn(async () => []),
    getFileContent: jest.fn(async () => null),
  },
}));

jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn(), getAllNotes: jest.fn(async () => []), createNote: jest.fn() },
}));

jest.mock('@/services/RepoPullService', () => ({
  pullFromSingleRepo: jest.fn(),
}));

import { GitHubService } from '@/services/GitHubService';
import { StorageService } from '@/services/StorageService';
import { pullFromSingleRepo } from '@/services/RepoPullService';
import { RepoFileSyncService } from '@/services/RepoFileSyncService';
import type { GitRepository } from '@/services/GitService';

const SSH_PATH = 'git.example.com/me-notes';

const repos: GitRepository[] = [
  { id: 'ssh:1', name: 'me-notes', path: SSH_PATH, provider: 'ssh', remoteUrl: 'git@git.example.com:me/notes.git' },
  { id: 'github:1', name: 'notes', path: 'octo/notes', provider: 'github' },
];

describe('RepoFileSyncService.syncRepoFiles', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue(repos);
  });

  it('pulls an SSH repository through git and never calls the GitHub Contents API', async () => {
    jest.mocked(pullFromSingleRepo).mockResolvedValue({ repos: 1, notes: 3, canvases: 1, todos: 2, templates: 0 });

    const result = await RepoFileSyncService.syncRepoFiles(SSH_PATH);

    expect(pullFromSingleRepo).toHaveBeenCalledWith(SSH_PATH);
    expect(GitHubService.getRepoContents).not.toHaveBeenCalled();
    expect(result).toEqual({ total: 6, created: 6, skipped: 0, errors: [] });
  });

  it('reports a pull failure as a sync error instead of throwing', async () => {
    jest.mocked(pullFromSingleRepo).mockRejectedValue(new Error('SSH host key for h:22 is not trusted yet'));

    const result = await RepoFileSyncService.syncRepoFiles(SSH_PATH);

    expect(result.created).toBe(0);
    expect(result.errors).toEqual(['SSH host key for h:22 is not trusted yet']);
  });

  it('reports notes already imported as skipped when the pull brings nothing new', async () => {
    jest.mocked(pullFromSingleRepo).mockResolvedValue({ repos: 1, notes: 0, canvases: 0, todos: 0, templates: 0 });
    jest.mocked(StorageService.getAllNotes).mockResolvedValue([
      { id: '1', repo: SSH_PATH },
      { id: '2', repo: SSH_PATH },
      { id: '3', repo: 'octo/notes' },
    ] as never);

    await expect(RepoFileSyncService.syncRepoFiles(SSH_PATH)).resolves.toEqual({
      total: 2,
      created: 0,
      skipped: 2,
      errors: [],
    });
  });

  it('reports a genuinely empty SSH repository as no files', async () => {
    jest.mocked(pullFromSingleRepo).mockResolvedValue({ repos: 1, notes: 0, canvases: 0, todos: 0, templates: 0 });
    jest.mocked(StorageService.getAllNotes).mockResolvedValue([{ id: '3', repo: 'octo/notes' }] as never);

    await expect(RepoFileSyncService.syncRepoFiles(SSH_PATH)).resolves.toEqual({
      total: 0,
      created: 0,
      skipped: 0,
      errors: [],
    });
  });

  it('keeps listing a hosted repository through the GitHub Contents API', async () => {
    await RepoFileSyncService.syncRepoFiles('octo/notes');

    expect(GitHubService.getRepoContents).toHaveBeenCalledWith('octo', 'notes', '');
    expect(pullFromSingleRepo).not.toHaveBeenCalled();
  });
});
