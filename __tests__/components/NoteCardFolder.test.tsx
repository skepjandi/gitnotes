import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';

import NoteCard from '../../src/components/NoteCard';
import type { Note } from '../../src/models/Note';

jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('../../src/hooks/useResponsive', () => ({ useResponsive: () => ({ isTablet: false }) }));
jest.mock('../../src/hooks/useNoteTags', () => ({ useNoteTags: () => ({ allTags: [] }) }));
jest.mock('../../src/components/TagChips', () => ({ TagChips: () => null }));
jest.mock('../../src/contexts/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    style: 'default',
    colors: { text: '#111', textSecondary: '#666', primary: '#07f', border: '#ddd', surface: '#fff' },
  }),
}));

const pulledNote = {
  id: 'n1',
  title: 'Test Books rest',
  content: 'hello',
  tags: [],
  repo: 'owner/repo',
  filePath: 'Test/Books/rest.md',
  format: 'markdown',
  createdAt: 1,
  updatedAt: 1,
} as unknown as Note;

describe('NoteCard folder display', () => {
  it('shows the filename as the title and the full folder path beneath it', () => {
    const { getByText, queryByText } = render(<NoteCard note={pulledNote} onPress={jest.fn()} />);
    expect(getByText('rest')).toBeTruthy();
    expect(getByText('Test/Books')).toBeTruthy();
    expect(queryByText('Test Books rest')).toBeNull();
  });

  it('reports the note and folder when the folder chip is pressed, without opening the note', () => {
    const onPress = jest.fn();
    const onFolderPress = jest.fn();
    const { getByTestId } = render(<NoteCard note={pulledNote} onPress={onPress} onFolderPress={onFolderPress} />);
    fireEvent.press(getByTestId('note-card.button.folder'));
    expect(onFolderPress).toHaveBeenCalledWith(pulledNote, 'Test/Books');
  });

  it('shows no folder chip for root-level notes', () => {
    const rootNote = { ...pulledNote, filePath: 'rest.md' } as Note;
    const { queryByTestId } = render(<NoteCard note={rootNote} onPress={jest.fn()} />);
    expect(queryByTestId('note-card.button.folder')).toBeNull();
  });
});
