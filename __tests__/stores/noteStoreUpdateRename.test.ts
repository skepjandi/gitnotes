import type { Note } from '@/models/Note';
import { StorageService } from '@/services/StorageService';
import { commitRename } from '@/services/git/commitOps';
import { useNoteStore } from '@/stores/noteStore';

jest.mock('@/services/StorageService', () => ({
  StorageService: { updateNote: jest.fn() },
}));

jest.mock('@/services/cloneSyncServiceImpl', () => ({
  CloneSyncService: { save: jest.fn(), listTree: jest.fn() },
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
  filePath: 'My Note.md',
  format: 'markdown',
};

describe('noteStore.updateNote rename detection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (StorageService.updateNote as jest.Mock).mockImplementation(async (input) => ({ ...importedNote, ...input }));
    useNoteStore.setState({ notes: [importedNote], error: null });
  });

  it('does not rename a note whose path is not the slugged title when title and folder are unchanged', async () => {
    await useNoteStore.getState().updateNote({
      id: 'note-1',
      title: ' My Note ',
      folderPath: '',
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
      expect.objectContaining({ prevFilePath: 'My Note.md', filePath: 'notes/renamed.md' }),
    );
  });
});
