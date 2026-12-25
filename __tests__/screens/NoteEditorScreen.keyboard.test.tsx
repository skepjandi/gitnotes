import React from 'react';
import { render } from '@testing-library/react-native';

const mockDocument: Record<string, unknown> = {};
const mockPreviewCalls: Array<{ content: string }> = [];
let mockSideBySide = false;

jest.mock('@react-navigation/native', () => ({
  usePreventRemove: jest.fn(),
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: { noteId: 'n1' } }),
}));
jest.mock('@/contexts/NoteContext', () => ({
  useNotes: () => ({ notes: [], getNoteById: () => undefined, createNote: jest.fn(), updateNote: jest.fn() }),
}));
jest.mock('@/contexts/CanvasContext', () => ({ useCanvases: () => ({ canvases: [] }) }));
jest.mock('@/contexts/FolderContext', () => ({ useFolders: () => ({ folders: [] }) }));
jest.mock('@/contexts/RepoContext', () => ({ useRepos: () => ({ repositories: [] }) }));
jest.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ authState: { token: 't' }, activeAccountId: 'a' }) }));
jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return { useTheme: () => ({ ...SAFE_DEFAULT_THEME, isDark: false }) };
});
jest.mock('@/hooks/useResponsive', () => ({ useResponsive: () => ({ sideBySide: mockSideBySide }) }));
jest.mock('@/utils/preview', () => ({ getMarkdownStyles: () => ({}) }));
jest.mock('@/stores/renderStyleStore', () => ({ useRenderStyle: () => undefined }));
jest.mock('@/hooks/useSafeBack', () => ({ useSafeBack: () => jest.fn() }));
jest.mock('@/hooks/useGitRefreshEvent', () => ({ subscribeGitContentRefresh: () => () => undefined }));
jest.mock('@/hooks/useNoteHistory', () => ({ useNoteHistory: () => ({}) }));
jest.mock('@/services/note/NoteHistoryService', () => ({ isNoteEligibleForHistory: () => false }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
jest.mock('@/components/ui/ErrorBoundary', () => ({ ErrorBoundary: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('@/components/ui/SafeAreaView', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View };
});
jest.mock('@/components/VoiceInputModal', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/FolderSelectionDialog', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/editor/CanvasPickerModal', () => ({ CanvasPickerModal: () => null }));
jest.mock('@/components/editor/EditorHeader', () => ({ EditorHeader: () => null }));
jest.mock('@/components/editor/EditorToolbar', () => ({ EditorToolbar: () => null }));
jest.mock('@/components/editor/NoteEditorForm', () => ({ NoteEditorForm: () => null }));
jest.mock('@/components/editor/NotePreviewPane', () => ({ NotePreviewPane: () => null }));
jest.mock('@/components/editor/NoteViewer', () => ({ NoteViewer: () => null }));
jest.mock('@/components/editor/NoteHistoryModal', () => ({ NoteHistoryModal: () => null }));
jest.mock('@/components/editor/useNoteEditorDocument', () => ({ useNoteEditorDocument: () => mockDocument }));
jest.mock('@/components/editor/useNoteEditorPreview', () => ({
  useNoteEditorPreview: (args: { content: string }) => {
    mockPreviewCalls.push({ content: args.content });
    return {};
  },
}));

import NoteEditorScreen from '@/screens/NoteEditorScreen';

function setDocument(overrides: Record<string, unknown>) {
  Object.assign(mockDocument, {
    notFound: false,
    noteFormat: 'markdown',
    title: 't',
    isEditing: true,
    hasChanges: false,
    ...overrides,
  });
}

beforeEach(() => {
  mockPreviewCalls.length = 0;
  mockSideBySide = false;
});

describe('NoteEditorScreen keyboard avoidance', () => {
  it.each(['ios', 'android'])('uses padding keyboard avoidance on %s', (os) => {
    jest.requireMock('react-native').Platform.OS = os;
    setDocument({ content: 'hello' });
    const { UNSAFE_getByProps } = render(<NoteEditorScreen />);
    expect(UNSAFE_getByProps({ behavior: 'padding' })).toBeTruthy();
  });
});

describe('NoteEditorScreen preview derivation while typing', () => {
  it('keeps the preview source frozen while editing in a single pane', () => {
    setDocument({ content: 'before', isEditing: false });
    const { rerender } = render(<NoteEditorScreen />);
    setDocument({ content: 'before', isEditing: true });
    rerender(<NoteEditorScreen />);
    setDocument({ content: 'before and typed', isEditing: true });
    rerender(<NoteEditorScreen />);

    expect(mockPreviewCalls.map((c) => c.content)).toEqual(['before', 'before', 'before']);
  });

  it('feeds the preview the final content once editing ends', () => {
    setDocument({ content: 'before', isEditing: true });
    const { rerender } = render(<NoteEditorScreen />);
    setDocument({ content: 'after', isEditing: true });
    rerender(<NoteEditorScreen />);
    setDocument({ content: 'after', isEditing: false });
    rerender(<NoteEditorScreen />);

    expect(mockPreviewCalls[mockPreviewCalls.length - 1].content).toBe('after');
  });

  it('keeps the live preview updating in side-by-side mode', () => {
    mockSideBySide = true;
    setDocument({ content: 'a', isEditing: true });
    const { rerender } = render(<NoteEditorScreen />);
    setDocument({ content: 'ab', isEditing: true });
    rerender(<NoteEditorScreen />);

    expect(mockPreviewCalls.map((c) => c.content)).toEqual(['a', 'ab']);
  });
});
