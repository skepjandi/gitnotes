/**
 * Writes to an arbitrary-host SSH repository authenticate with its stored SSH
 * key, never a GitHub credential. A user whose only repository is on an SSH
 * server has no GitHub login, so the per-repo "is GitHub authenticated" gates
 * in the note, canvas, todo and template writers must not block it. Hosted
 * repositories keep the existing gate.
 */

jest.mock('@/services/GitHubService', () => ({
  GitHubService: {
    isAuthenticated: jest.fn(() => false),
    isAuthenticatedAsync: jest.fn(async () => false),
    getRepoPrivacy: jest.fn(async () => null),
  },
}));

jest.mock('@/services/AuthService', () => ({
  AuthService: { getTokenById: jest.fn(async () => null) },
}));

jest.mock('@/services/cloneSyncServiceImpl', () => ({
  CloneSyncService: { save: jest.fn() },
}));

jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn() },
}));

jest.mock('@/services/git/resolveBranch', () => ({
  resolveBranch: jest.fn(async () => 'main'),
}));

jest.mock('@/services/git/defaultsPolicy', () => ({
  resolveDefaultFolder: jest.fn(() => 'notes/'),
  resolveDefaultRepo: jest.fn(async () => 'git.example.com/me-notes'),
}));

jest.mock('@/services/crdt/crdtRepoSettings', () => ({
  isCrdtMergeEnabled: jest.fn(async () => false),
}));

jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: {
    isCloned: jest.fn(async () => false),
    readFile: jest.fn(async () => null),
  },
}));

import { CloneSyncService } from '@/services/cloneSyncServiceImpl';
import { StorageService } from '@/services/StorageService';
import { GitHubService } from '@/services/GitHubService';
import { deleteNoteFromGitHub, syncNoteToGitHub } from '@/services/NoteGitHubSyncService';
import { deleteCanvasFromGitHub, syncCanvasToGitHub } from '@/services/CanvasGitHubSyncService';
import { deleteTodoFromGitHub, syncTodoToGitHub } from '@/services/TodoGitHubSyncService';
import { deleteTemplateFromGitHub, syncTemplateToGitHub } from '@/services/TemplateGitHubSyncService';
import type { GitRepository } from '@/services/GitService';

const SSH_PATH = 'git.example.com/me-notes';
const HOSTED_PATH = 'octo/notes';

const savedRepos: GitRepository[] = [
  { id: 'ssh:1', name: 'me-notes', path: SSH_PATH, provider: 'ssh', remoteUrl: 'git@git.example.com:me/notes.git' },
  { id: 'github:1', name: 'notes', path: HOSTED_PATH, provider: 'github' },
];

const NOT_AUTHENTICATED = { success: false, error: 'GitHub not authenticated' };

const note = (repo: string) =>
  syncNoteToGitHub({ repo, branch: 'main', filePath: 'a.md', title: 'A', content: 'hi', format: 'md' } as never);
const noteDelete = (repo: string) =>
  deleteNoteFromGitHub({ repo, branch: 'main', filePath: 'a.md', title: 'A' });
const canvas = (repo: string) =>
  syncCanvasToGitHub({ repo, branch: 'main', filePath: 'c.json', title: 'C', scene: { elements: [] } as never });
const canvasDelete = (repo: string) =>
  deleteCanvasFromGitHub({ repo, branch: 'main', filePath: 'c.json', title: 'C' });
const todo = (repo: string) =>
  syncTodoToGitHub({ repo, branch: 'main', filePath: 't.json', todo: { text: 'T' } } as never);
const todoDelete = (repo: string) =>
  deleteTodoFromGitHub({ repo, branch: 'main', filePath: 't.json' } as never);
const template = (repo: string) =>
  syncTemplateToGitHub({
    repoPath: repo,
    branch: 'main',
    template: { id: 'x', name: 'T', content: '# T', isCustom: true, createdAt: 1, updatedAt: 1, filePath: 'templates/t.md' },
  });
const templateDelete = (repo: string) =>
  deleteTemplateFromGitHub({ repoPath: repo, branch: 'main', filePath: 'templates/t.md', name: 'T' });

type Writer = (repo: string) => Promise<{ success: boolean; error?: string }>;

// `todo delete` has never had a GitHub gate, so there is nothing to keep for hosted repos.
const gatedWriters: Array<[string, Writer]> = [
  ['note upsert', note],
  ['note delete', noteDelete],
  ['canvas upsert', canvas],
  ['canvas delete', canvasDelete],
  ['todo upsert', todo],
  ['template upsert', template],
  ['template delete', templateDelete],
];
const writers: Array<[string, Writer]> = [...gatedWriters, ['todo delete', todoDelete]];

describe('per-repo GitHub auth gates', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockReturnValue();
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue(savedRepos);
    jest.mocked(GitHubService.isAuthenticatedAsync).mockResolvedValue(false);
    jest.mocked(CloneSyncService.save).mockResolvedValue({ success: true } as never);
  });

  afterEach(() => jest.restoreAllMocks());

  describe.each(writers)('%s', (_name, write) => {
    it('saves an SSH repository through the clone without any GitHub login', async () => {
      const result = await write(SSH_PATH);

      expect(result.error).toBeUndefined();
      expect(result.success).toBe(true);
      expect(CloneSyncService.save).toHaveBeenCalledWith(expect.objectContaining({ repoPath: SSH_PATH }));
    });

    it('still lets a hosted repository through when GitHub is authenticated', async () => {
      jest.mocked(GitHubService.isAuthenticatedAsync).mockResolvedValue(true);

      const result = await write(HOSTED_PATH);

      expect(result.success).toBe(true);
      expect(CloneSyncService.save).toHaveBeenCalledWith(expect.objectContaining({ repoPath: HOSTED_PATH }));
    });
  });

  describe.each(gatedWriters)('%s', (_name, write) => {
    it('still refuses a hosted repository when GitHub is not authenticated', async () => {
      const result = await write(HOSTED_PATH);

      expect(result).toEqual(NOT_AUTHENTICATED);
      expect(CloneSyncService.save).not.toHaveBeenCalled();
    });
  });

  it('does not treat a repository sharing a name prefix with an SSH repo as SSH', async () => {
    const result = await note('git.example.com/me-notes-other');

    expect(result).toEqual(NOT_AUTHENTICATED);
  });
});
