import type { Note } from '@/models/Note';
import { renderHook, act, waitFor } from '@testing-library/react-native';
import { useNoteEditorDocument } from '@/components/editor/useNoteEditorDocument';

jest.mock('@/services/LastSelectionPreferenceService', () => ({
  LastSelectionPreferenceService: {
    get: jest.fn(),
    set: jest.fn(),
  },
}));

jest.mock('@/services/git/defaultsPolicy', () => ({
  resolveDefaultFolder: jest.fn(() => 'notes/'),
  resolveDefaultRepo: jest.fn(),
  resolveDefaultBranch: jest.fn(),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

jest.mock('@/services/GitService', () => ({
  GitService: {
    getBranches: jest.fn().mockResolvedValue([{ name: 'main', isCurrent: true }]),
    getRepositoryFolders: jest.fn().mockResolvedValue([]),
  },
}));

jest.mock('@/hooks/useHardWrap', () => ({
  useHardWrap: () => ({ hardWrapEnabled: false }),
  applyHardWrap: (content: string) => content,
}));

jest.mock('expo-image-picker', () => ({}));

const mockClose = jest.fn();
jest.mock('@/hooks/useDiscardGuard', () => ({ useDiscardGuard: () => mockClose }));
jest.mock('@/hooks/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));

jest.mock('@/stores/noteStore', () => ({
  useNoteStore: {
    getState: jest.fn(() => ({
      upsertNote: jest.fn().mockResolvedValue({ success: true }),
    })),
  },
}));

jest.mock('@/stores/githubActivityStore', () => ({
  githubActivity: { begin: jest.fn(), end: jest.fn() },
}));

jest.mock('@/stores/gitOperationStore', () => ({
  gitOperationRegistry: {
    begin: jest.fn(() => 'test-op'),
    fail: jest.fn(),
    succeed: jest.fn(),
  },
  useGitOperationStore: {
    getState: jest.fn(() => ({
      ops: [],
    })),
  },
  GIT_OP_ALL_REPOS: 'all',
}));

jest.mock('@/services/cloneSyncServiceImpl', () => ({
  NoteSyncQueueService: {
    enqueueNoteUpsert: jest.fn(),
    onMutationSucceeded: jest.fn(),
    onDroppedMutation: jest.fn(),
  },
}));

interface CreateParamsOptions {
  noteId?: string;
  initialFormat?: 'markdown' | 'neorg' | 'org' | 'pdf' | 'json';
  initialTitle?: string;
  initialContent?: string;
  initialTags?: string[];
  initialRepo?: string;
  initialBranch?: string;
  initialFolderPath?: string;
  activeAccountId?: string | null;
  repositories?: { path: string; branch: string }[];
  folders?: unknown[];
  notes?: Note[];
  getNoteById?: (id: string) => Note | undefined;
  createNote?: (...args: unknown[]) => Promise<unknown>;
  updateNote?: (...args: unknown[]) => Promise<unknown>;
}

function createParams(overrides: CreateParamsOptions = {}) {
  const getNoteById = overrides.getNoteById ?? jest.fn();
  return {
    noteId: overrides.noteId ?? undefined,
    initialFormat: overrides.initialFormat ?? 'markdown',
    initialTitle: overrides.initialTitle ?? '',
    initialContent: overrides.initialContent ?? '',
    initialTags: overrides.initialTags ?? [],
    initialRepo: overrides.initialRepo ?? 'owner/repo',
    initialBranch: overrides.initialBranch ?? 'main',
    initialFolderPath: overrides.initialFolderPath ?? undefined,
    activeAccountId: overrides.activeAccountId ?? 'account-1',
    repositories: overrides.repositories ?? [{ path: 'owner/repo', branch: 'main' }],
    folders: overrides.folders ?? [],
    notes: overrides.notes ?? [],
    getNoteById,
    createNote: overrides.createNote ?? jest.fn().mockResolvedValue({ id: 'new-note-id' }),
    updateNote: overrides.updateNote ?? jest.fn().mockResolvedValue(true),
  };
}

function createExistingNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'note-1',
    title: 'Test Note',
    content: 'Test content',
    createdAt: 1,
    updatedAt: 1,
    tags: [],
    repo: 'owner/repo',
    branch: 'main',
    folderPath: undefined,
    filePath: 'notes/test.md',
    ...overrides,
  };
}

describe('useNoteEditorDocument saving the header', () => {
  const content = '---\ntags: [work]\n---\n# Plan\n';

  function open(note: Note | undefined, params: CreateParamsOptions = {}) {
    const updateNote = jest.fn().mockImplementation(async (input) => ({ ...note, ...input }));
    const createNote = jest.fn().mockImplementation(async (input) => ({ id: 'new', ...input }));
    const { result } = renderHook(() =>
      useNoteEditorDocument(
        createParams({ noteId: note?.id, notes: note ? [note] : [], getNoteById: () => note, updateNote, createNote, ...params }) as never,
      ),
    );
    return { result, updateNote, createNote };
  }

  it('saves the text as it is', async () => {
    const { result, updateNote } = open(createExistingNote({ content, tags: ['work'] }));
    act(() => result.current.handleContentChange(`${content}more\n\n`));
    await act(() => result.current.handleSave());
    expect(updateNote).toHaveBeenCalledWith(expect.objectContaining({ content: `${content}more\n\n`, tags: ['work'] }));
  });

  it('takes tags that were changed in the text', async () => {
    const { result, updateNote } = open(createExistingNote({ content, tags: ['work'] }));
    act(() => result.current.handleContentChange(content.replace('work', 'home, garden')));
    await act(() => result.current.handleSave());
    expect(updateNote).toHaveBeenCalledWith(expect.objectContaining({ tags: ['home', 'garden'] }));
    expect(result.current.tags).toEqual(['home', 'garden']);
  });

  it('prefers the tag field when that was used', async () => {
    const { result, updateNote } = open(createExistingNote({ content, tags: ['work'] }));
    act(() => {
      result.current.handleContentChange(content.replace('work', 'home'));
      result.current.handleTagsChange(['work', 'plan']);
    });
    await act(() => result.current.handleSave());
    expect(updateNote).toHaveBeenCalledWith(expect.objectContaining({ tags: ['work', 'plan'] }));
  });

  it('keeps tags of a note whose text has no header', async () => {
    const { result, updateNote } = open(createExistingNote({ content: 'text', tags: ['work'] }));
    act(() => result.current.handleContentChange('text 2'));
    await act(() => result.current.handleSave());
    expect(updateNote).toHaveBeenCalledWith(expect.objectContaining({ content: 'text 2', tags: ['work'] }));
  });

  it('keeps a header typed into a new note and ends the file with a line break', async () => {
    const { result, createNote } = open(undefined);
    act(() => result.current.handleContentChange(content.trim()));
    await act(() => result.current.handleSave());
    expect(createNote).toHaveBeenCalledWith(expect.objectContaining({ content, tags: ['work'] }));
  });
});

describe('useNoteEditorDocument folder choice', () => {
  const folder = { id: 'repo:notes/home', name: 'home', path: '/notes/home', parentId: 'repo:notes', createdAt: 0, updatedAt: 0 };

  function openNote(filePath: string) {
    const note = createExistingNote({ filePath });
    return renderHook(() =>
      useNoteEditorDocument(
        createParams({ noteId: note.id, notes: [note], getNoteById: () => note, folders: [folder] }) as never,
      ),
    ).result;
  }

  it('marks the folder the note is in', () => {
    expect(openNote('notes/home/garden.md').current.selectedFolderId).toBe(folder.id);
    expect(openNote('README.md').current.selectedFolderId).toBeNull();
    expect(openNote('elsewhere/a.md').current.selectedFolderId).toBeUndefined();
  });

  it('takes the chosen folder and the top of the repository', () => {
    const result = openNote('elsewhere/a.md');
    act(() => result.current.handleFolderSelect(folder));
    expect(result.current.folderPath).toBe('notes/home');
    act(() => result.current.handleFolderSelect(null));
    expect(result.current.folderPath).toBe('/');
  });
});

describe('useNoteEditorDocument folderPath defaults', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('new note defaults folderPath to notes (normalized from notes/)', async () => {
    const { result } = renderHook(() => useNoteEditorDocument(createParams()));
    expect(result.current.folderPath).toBe('notes');
  });

  it('new note respects explicit initialFolderPath', async () => {
    const params = createParams({ initialFolderPath: '/Work' });
    const { result } = renderHook(() => useNoteEditorDocument(params));
    expect(result.current.folderPath).toBe('/Work');
  });

  it('existing note without a file uses its folderPath', async () => {
    const existingNote = createExistingNote({ folderPath: '/Work', filePath: undefined });
    const params = createParams({
      noteId: 'note-1',
      getNoteById: jest.fn(() => existingNote),
    });
    const { result } = renderHook(() => useNoteEditorDocument(params));

    await waitFor(() => {
      expect(result.current.folderPath).toBe('/Work');
    });
  });

  it('existing note takes its folder from its file', async () => {
    const existingNote = createExistingNote({
      folderPath: 'elsewhere',
      filePath: 'notes/imported.md',
    });
    const params = createParams({
      noteId: 'note-1',
      getNoteById: jest.fn(() => existingNote),
    });
    const { result } = renderHook(() => useNoteEditorDocument(params));

    await waitFor(() => {
      expect(result.current.folderPath).toBe('notes');
    });
  });

  it('existing note with root-level filePath is at the top of the repository', async () => {
    const existingNote = createExistingNote({
      folderPath: undefined,
      filePath: 'imported.md',
    });
    const params = createParams({
      noteId: 'note-1',
      getNoteById: jest.fn(() => existingNote),
    });
    const { result } = renderHook(() => useNoteEditorDocument(params));

    await waitFor(() => {
      expect(result.current.folderPath).toBe('/');
    });
  });

  it('cancel edit restores folderPath for existing note', async () => {
    const existingNote = createExistingNote({
      folderPath: undefined,
      filePath: 'notes/cancel.md',
    });
    const getNoteById = jest.fn(() => existingNote);
    const params = createParams({
      noteId: 'note-1',
      getNoteById,
      initialTitle: 'Some Title',
      initialContent: 'Some content',
    });
    const { result } = renderHook(() => useNoteEditorDocument(params));

    await waitFor(() => {
      expect(result.current.folderPath).toBe('notes');
    });

    // Trigger a change so hasChanges is true — required for Alert to fire on cancel
    await act(async () => {
      result.current.handleTitleChange('Modified Title');
    });

    // Simulate cancel — the Alert callback restores from existingNote
    const { Alert } = require('react-native');
    const alertSpy = jest.spyOn(Alert, 'alert');
    result.current.handleCancelEdit();

    // Find the destructive "Discard" button callback and invoke it
    const alertCalls = alertSpy.mock.calls;
    expect(alertCalls.length).toBe(1);
    const buttons = alertCalls[0][2];
    const discardAction = buttons.find((b: { style?: string }) => b.style === 'destructive');
    expect(discardAction).toBeDefined();
    await act(async () => {
      discardAction.onPress();
    });

    // After cancel, folderPath should be restored to 'notes' (from filePath 'notes/cancel.md')
    expect(result.current.folderPath).toBe('notes');
  });
});

describe('useNoteEditorDocument undo history', () => {
  const openNote = () => {
    const note = createExistingNote({ content: 'Body' });
    const rendered = renderHook(() =>
      useNoteEditorDocument(createParams({ noteId: note.id, notes: [note], getNoteById: () => note }) as never),
    );
    expect(rendered.result.current.content).toBe('Body');
    return rendered.result;
  };

  it('has nothing to undo right after opening a note', () => {
    const editor = openNote();

    expect(editor.current.canUndo).toBe(false);
    act(() => editor.current.handleUndo());
    expect(editor.current.content).toBe('Body');
  });

  it('undoes edits back to the saved text and no further', () => {
    const editor = openNote();

    act(() => editor.current.handleContentChange('Body, edited'));
    act(() => editor.current.handleUndo());

    expect(editor.current.content).toBe('Body');
    expect(editor.current.canUndo).toBe(false);
  });

  it('does not count the repository filled in for a new note as a change', () => {
    const { result } = renderHook(() =>
      useNoteEditorDocument({ ...createParams(), initialTitle: 'Journal 2026-12-25' }),
    );
    act(() => result.current.handleRepoChange('me/notes', true));
    expect(result.current.repo).toBe('me/notes');
    expect(result.current.hasChanges).toBe(false);

    act(() => result.current.handleRepoChange('me/work'));
    expect(result.current.hasChanges).toBe(true);
  });
});
