jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('@/services/GitHubService', () => ({ GitHubService: {} }));
jest.mock('@/services/AuthService', () => ({ AuthService: {} }));
jest.mock('@/services/git/LocalGitWriter', () => ({ LocalGitWriter: {} }));
jest.mock('@/services/git/gitHostFactory', () => ({ getGitHostService: jest.fn() }));
jest.mock('@/services/git/GitFsService', () => ({ GitFsService: { listTree: jest.fn() } }));

import { fetchChildren } from '@/components/repo/repoTreeShared';
import { getGitHostService } from '@/services/git/gitHostFactory';
import { GitFsService } from '@/services/git/GitFsService';

const tree = [
  { path: 'README.md', type: 'blob' as const, sha: 'a' },
  { path: 'notes', type: 'tree' as const, sha: 'b' },
  { path: 'notes/one.md', type: 'blob' as const, sha: 'c' },
  { path: 'notes/deep', type: 'tree' as const, sha: 'd' },
  { path: 'notes/deep/two.md', type: 'blob' as const, sha: 'e' },
  { path: 'notes-archive', type: 'tree' as const, sha: 'f' },
  { path: 'notes-archive/old.md', type: 'blob' as const, sha: 'g' },
];

describe('fetchChildren for SSH repositories', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(GitFsService.listTree).mockResolvedValue(tree);
  });

  it('lists the root from the local clone, folders first, without calling a hosting API', async () => {
    const children = await fetchChildren('git.example.com', 'me-notes', '', 'main', 'ssh');

    expect(GitFsService.listTree).toHaveBeenCalledWith({ repoPath: 'git.example.com/me-notes', ref: 'HEAD' });
    expect(getGitHostService).not.toHaveBeenCalled();
    expect(children.map((c) => `${c.type}:${c.name}`)).toEqual(['dir:notes', 'dir:notes-archive', 'file:README.md']);
  });

  it('lists only the direct children of a folder, with full paths', async () => {
    const children = await fetchChildren('git.example.com', 'me-notes', 'notes', 'main', 'ssh');

    expect(children.map((c) => c.path)).toEqual(['notes/deep', 'notes/one.md']);
  });

  it('does not treat a sibling folder that shares a name prefix as a child', async () => {
    const children = await fetchChildren('git.example.com', 'me-notes', 'notes', undefined, 'ssh');

    expect(children.map((c) => c.path)).not.toContain('notes-archive');
    expect(children.map((c) => c.path)).not.toContain('notes-archive/old.md');
  });

  it('accepts a folder path with a trailing slash', async () => {
    const children = await fetchChildren('git.example.com', 'me-notes', 'notes/', undefined, 'ssh');

    expect(children.map((c) => c.path)).toEqual(['notes/deep', 'notes/one.md']);
  });

  it('returns nothing for a folder that is not in the clone', async () => {
    await expect(fetchChildren('git.example.com', 'me-notes', 'missing', undefined, 'ssh')).resolves.toEqual([]);
  });

  it('keeps using the hosting API for hosted providers', async () => {
    const listContents = jest.fn().mockResolvedValue([{ name: 'a.md', path: 'a.md', type: 'file', sha: 's', size: 1 }]);
    jest.mocked(getGitHostService).mockReturnValue({ listContents } as never);

    const children = await fetchChildren('octo', 'notes', '', 'main', 'github');

    expect(getGitHostService).toHaveBeenCalledWith('github');
    expect(listContents).toHaveBeenCalledWith('octo', 'notes', '', 'main');
    expect(GitFsService.listTree).not.toHaveBeenCalled();
    expect(children).toHaveLength(1);
  });
});
