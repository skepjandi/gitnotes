import type { Note } from '@/models/Note';
import { CloneSyncService } from '@/services/cloneSyncServiceImpl';
import { StorageService } from '@/services/StorageService';
import { useNoteStore } from '@/stores/noteStore';

jest.mock('@/services/StorageService', () => ({ StorageService: { updateNote: jest.fn() } }));
jest.mock('@/services/cloneSyncServiceImpl', () => ({
  CloneSyncService: { save: jest.fn(), listFolderFiles: jest.fn(async () => []) },
  NoteSyncQueueService: { onMutationSucceeded: jest.fn(), onDroppedMutation: jest.fn() },
}));
jest.mock('@/services/git/defaultsPolicy', () => ({
  resolveDefaultFolder: jest.fn(() => 'notes/'),
  resolveDefaultRepo: jest.fn(),
  resolveDefaultBranch: jest.fn(async () => 'main'),
}));

const note: Note = {
  id: 'n1',
  title: 'Plan',
  content: '# Plan',
  createdAt: 1,
  updatedAt: 1,
  tags: [],
  repo: 'me/notes',
  branch: 'main',
  filePath: 'notes/Plan.md',
  format: 'markdown',
};

describe('noteStore.editNote', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(CloneSyncService.save).mockResolvedValue({ success: true });
    jest.mocked(StorageService.updateNote).mockImplementation(async (input) => ({ ...note, ...input }) as Note);
    useNoteStore.setState({ notes: [note], error: null });
  });

  it('writes a new color to the file, where the next pull reads it', async () => {
    await expect(useNoteStore.getState().editNote({ id: 'n1', color: 'blue' })).resolves.toMatchObject({ color: 'blue' });

    expect(CloneSyncService.save).toHaveBeenCalledWith(
      expect.objectContaining({ filePath: 'notes/Plan.md', content: expect.stringMatching(/color: blue[^]*# Plan/) }),
    );
  });

  it('reports a failed write', async () => {
    jest.mocked(CloneSyncService.save).mockResolvedValue({ success: false, error: 'disk full' });

    await expect(useNoteStore.getState().editNote({ id: 'n1', content: 'new' })).resolves.toBeNull();
    expect(useNoteStore.getState().error).toBe('disk full');
  });

  it('does not blank the file of a note whose content was not loaded', async () => {
    useNoteStore.setState({ notes: [{ ...note, content: '' }] });
    jest.mocked(StorageService.updateNote).mockResolvedValue({ ...note, content: '', color: 'blue' });

    await useNoteStore.getState().editNote({ id: 'n1', color: 'blue' });

    expect(CloneSyncService.save).not.toHaveBeenCalled();
  });
});
