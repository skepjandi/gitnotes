import { pullTemplatesFromConfiguredRepo } from '@/services/RepoPullService';
import { StorageService } from '@/services/StorageService';
import { parseTemplateMarkdown, serializeTemplate } from '@/services/TemplateMarkdownService';
import type { NoteTemplate } from '@/services/TemplateService';
import { GitFsService } from '@/services/git/GitFsService';

jest.mock('@/services/StorageService', () => ({
  StorageService: {
    getSavedRepositories: jest.fn(async () => [{ id: 'r', path: 'qa/notes', name: 'notes', provider: 'gitea', branch: 'main' }]),
    loadCustomTemplates: jest.fn(),
    saveCustomTemplates: jest.fn(),
    invalidateRepoFoldersCache: jest.fn(),
  },
}));
jest.mock('@/services/TemplateRepoPreferenceService', () => ({
  TemplateRepoPreferenceService: { get: jest.fn(async () => ({ repoPath: 'qa/notes' })) },
}));
jest.mock('@/services/git/repoAuth', () => ({ lacksGitHubLogin: jest.fn(async () => false) }));
jest.mock('@/services/git/branchResolver', () => ({ resolveBranch: jest.fn(async () => 'main') }));
jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: {
    isCloned: jest.fn(async () => true),
    pullWithFastForward: jest.fn(async () => ({ ok: true })),
    listTree: jest.fn(),
    readFile: jest.fn(),
    removeRepo: jest.fn(),
    restoreMissingObjects: jest.fn(async () => undefined),
  },
}));

const template: NoteTemplate = {
  id: 'custom-1',
  name: "What's new: a, b",
  icon: 'bulb-outline',
  description: 'short',
  title: 'Idea: ',
  tags: ['idea'],
  content: '## Why\n',
  isCustom: true,
  filePath: 'templates/idea.md',
  createdAt: 1,
  updatedAt: 2,
};

describe('template files', () => {
  it('reads back what it writes', () => {
    expect(parseTemplateMarkdown('templates/idea.md', serializeTemplate(template))).toEqual(template);
  });

  it('reads Windows line breaks and tags written as a list', () => {
    const file = '---\r\nname: Idea\r\ntags:\r\n  - one\r\n  - two\r\n---\r\n\r\n## Why\r\n';
    expect(parseTemplateMarkdown('templates/idea.md', file)).toMatchObject({ name: 'Idea', tags: ['one', 'two'], content: '## Why\n' });
  });
});

describe('pulling templates', () => {
  async function pull(local: NoteTemplate[], files: Record<string, string>) {
    jest.mocked(StorageService.saveCustomTemplates).mockClear();
    jest.mocked(StorageService.loadCustomTemplates).mockResolvedValue(local);
    jest.mocked(GitFsService.listTree).mockResolvedValue(
      Object.keys(files).map((path) => ({ path, type: 'blob' as const, sha: path, size: 1 })),
    );
    jest.mocked(GitFsService.readFile).mockImplementation(async ({ filepath }) => files[filepath]);
    const count = await pullTemplatesFromConfiguredRepo();
    return { count, saved: jest.mocked(StorageService.saveCustomTemplates).mock.calls[0][0] };
  }

  it.each([
    ['icon', { icon: 'bug-outline' as const }],
    ['description', { description: 'longer' }],
    ['title', { title: 'Plan: ' }],
    ['tags', { tags: ['plan'] }],
  ])('takes over a changed %s', async (_field, change) => {
    const { count, saved } = await pull([template], { 'templates/idea.md': serializeTemplate({ ...template, ...change }) });
    expect(count).toBe(1);
    expect(saved[0]).toMatchObject(change);
  });

  it('changes nothing for the same files', async () => {
    const { count, saved } = await pull([template], { 'templates/idea.md': serializeTemplate(template) });
    expect(count).toBe(0);
    expect(saved).toEqual([template]);
  });

  it('keeps a copied file as a template of its own', async () => {
    const files = {
      'templates/idea.md': serializeTemplate(template),
      'templates/idea-copy.md': serializeTemplate({ ...template, name: 'Copy' }),
    };
    const { saved } = await pull([template], files);
    expect(saved.map(({ name }) => name).sort()).toEqual(['Copy', template.name]);
    expect(new Set(saved.map(({ id }) => id)).size).toBe(2);
    expect((await pull(saved, files)).count).toBe(0);
  });

  it('restores missing objects instead of replacing the clone', async () => {
    jest.mocked(GitFsService.pullWithFastForward).mockClear();
    jest.mocked(GitFsService.pullWithFastForward).mockResolvedValueOnce({ ok: false, reason: 'unknown', error: 'object not found' });
    const { count } = await pull([], { 'templates/idea.md': serializeTemplate(template) });

    expect(count).toBe(1);
    expect(GitFsService.restoreMissingObjects).toHaveBeenCalledWith(expect.objectContaining({ repoPath: 'qa/notes', repoId: 'r' }));
    expect(GitFsService.pullWithFastForward).toHaveBeenCalledTimes(2);
    expect(GitFsService.removeRepo).not.toHaveBeenCalled();
  });
});
