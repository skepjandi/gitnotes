import type { Note } from '@/models/Note';
import { StorageService } from '@/services/StorageService';
import { CloneSyncService } from '@/services/cloneSyncServiceImpl';
import { commitRename } from '@/services/git/commitOps';
import { useNoteStore } from '@/stores/noteStore';

jest.mock('@/services/StorageService', () => ({
  StorageService: { updateNote: jest.fn() },
}));

jest.mock('@/services/cloneSyncServiceImpl', () => ({
  CloneSyncService: { save: jest.fn(), listFolderFiles: jest.fn(async () => []) },
  NoteSyncQueueService: { onMutationSucceeded: jest.fn(), onDroppedMutation: jest.fn() },
}));

jest.mock('@/services/git/CommitService', () => ({
  CommitService: { resolveAuthor: jest.fn(async () => ({ name: 'octocat', email: '' })) },
}));

jest.mock('@/services/git/commitOps', () => ({
  commitRename: jest.fn(async () => ({ success: true })),
}));

jest.mock('@/services/git/defaultsPolicy', () => ({
  resolveDefaultFolder: jest.fn(() => 'notes/'),
  resolveDefaultRepo: jest.fn(),
  resolveDefaultBranch: jest.fn(async () => 'main'),
}));

jest.mock('@/services/NoteGitHubSyncService', () => ({
  applyNoteTagsToContent: (content: string) => content,
  applyNoteColorToContent: (content: string) => content,
}));

jest.mock('@/stores/gitOperationStore', () => ({
  gitOperationRegistry: { begin: jest.fn(() => 'op'), fail: jest.fn(), succeed: jest.fn() },
  useGitOperationStore: { getState: jest.fn() },
}));

const importedNote: Note = {
  id: 'note-1',
  title: 'My Note',
  content: 'old',
  createdAt: 1,
  updatedAt: 1,
  tags: [],
  repo: 'owner/repo',
  branch: 'main',
  filePath: 'notes/My Note.md',
  folderPath: 'notes/',
  format: 'markdown',
};

describe('noteStore.updateNote rename detection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (StorageService.updateNote as jest.Mock).mockImplementation(async (input) => ({ ...importedNote, ...input }));
    useNoteStore.setState({ notes: [importedNote], error: null });
  });

  it.each([
    ['empty folder', { title: 'My Note', folderPath: '' }],
    ['undefined folder', { title: 'My Note', folderPath: undefined }],
    ['same folder', { title: 'My Note', folderPath: 'notes' }],
    ['trailing-slash folder', { title: 'My Note', folderPath: 'notes/' }],
    ['padded title', { title: ' My Note ', folderPath: 'notes' }],
  ])('does not rename an untouched note whose path is not the slugged title (%s)', async (_label, fields) => {
    await useNoteStore.getState().updateNote({
      id: 'note-1',
      ...fields,
      content: 'new',
      repo: 'owner/repo',
      branch: 'main',
    });

    expect(commitRename).not.toHaveBeenCalled();
    expect(StorageService.updateNote).toHaveBeenCalled();
  });

  it('renames when the title really changes', async () => {
    await useNoteStore.getState().updateNote({
      id: 'note-1',
      title: 'Renamed',
      content: 'new',
      repo: 'owner/repo',
      branch: 'main',
    });

    expect(commitRename).toHaveBeenCalledWith(
      expect.objectContaining({ prevFilePath: 'notes/My Note.md', filePath: 'notes/renamed.md' }),
    );
  });

  it.each([
    ['format', { format: 'neorg' as const }, 'notes/My Note.norg'],
    ['folder', { folderPath: 'work' }, 'work/My Note.md'],
    ['folder and format', { folderPath: 'work', format: 'org' as const }, 'work/My Note.org'],
    ['title and format', { title: 'Renamed', format: 'org' as const }, 'notes/renamed.org'],
  ])('moves only what changed (%s)', async (_label, fields, filePath) => {
    await useNoteStore.getState().updateNote({ id: 'note-1', content: 'new', repo: 'owner/repo', ...fields });

    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ prevFilePath: 'notes/My Note.md', filePath }));
  });

  it('keeps image links valid in a note that moves', async () => {
    const input = { id: 'note-1', content: '![a](images/a.png)', folderPath: 'work', repo: 'owner/repo' };

    const updated = await useNoteStore.getState().updateNote(input);

    expect(updated?.content).toBe('![a](../notes/images/a.png)');
    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ content: '![a](../notes/images/a.png)' }));
  });

  it('keeps a retitled note at the top of the repository', async () => {
    useNoteStore.setState({ notes: [{ ...importedNote, title: 'README', filePath: 'README.md', folderPath: undefined }] });

    await useNoteStore.getState().updateNote({ id: 'note-1', title: 'Start here', repo: 'owner/repo' });

    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ filePath: 'start-here.md' }));
  });

  it.each([
    ['notes/home/garden.md', 'notes', 'notes/garden.md'],
    ['notes/home/garden.md', '/', 'garden.md'],
    ['README.md', 'notes', 'notes/README.md'],
  ])('moves a pulled note from %s to the folder %s', async (from, folderPath, to) => {
    const title = from.replace(/^.*\/|\.md$/g, '');
    useNoteStore.setState({ notes: [{ ...importedNote, title, filePath: from, folderPath: undefined }] });

    await useNoteStore.getState().updateNote({ id: 'note-1', title, folderPath, repo: 'owner/repo' });

    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ prevFilePath: from, filePath: to }));
  });

  it("never renames onto another note's file", async () => {
    jest.mocked(CloneSyncService.listFolderFiles).mockResolvedValueOnce(['notes/My Note.md', 'notes/renamed.md']);

    await useNoteStore.getState().updateNote({ id: 'note-1', title: 'Renamed', content: 'new', repo: 'owner/repo' });

    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ filePath: 'notes/renamed-1.md' }));
    expect(StorageService.updateNote).toHaveBeenCalledWith(
      expect.objectContaining({ filePath: 'notes/renamed-1.md' }),
    );
  });

  it("renames on the repo's resolved branch when the note stores none", async () => {
    const { resolveDefaultBranch } = jest.requireMock('@/services/git/defaultsPolicy');
    resolveDefaultBranch.mockResolvedValueOnce('master');
    const branchlessNote: Note = { ...importedNote, branch: undefined };
    useNoteStore.setState({ notes: [branchlessNote], error: null });

    await useNoteStore.getState().updateNote({ id: 'note-1', title: 'Renamed', content: 'new', repo: 'owner/repo' });

    expect(commitRename).toHaveBeenCalledWith(expect.objectContaining({ branch: 'master' }));
  });
});
