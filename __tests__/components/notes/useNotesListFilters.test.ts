import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useNotesListFilters } from '../../../src/components/notes/useNotesListFilters';
import { Note, NoteFormat, filterNotesBySearch } from '../../../src/models/Note';

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: `note-${Math.random().toString(36).slice(2)}`,
    repo: 'test-repo',
    branch: 'main',
    title: 'Test Note',
    content: 'Test content',
    format: 'markdown' as NoteFormat,
    createdAt: 1,
    updatedAt: 1,
    isPinned: false,
    tags: [],
    ...overrides,
  };
}

function renderFilters(notes: Note[], searchQuery = '', persistenceKey?: string) {
  return renderHook(() =>
    useNotesListFilters({
      notes,
      filteredNotes: filterNotesBySearch(notes, searchQuery),
      searchQuery,
      persistenceKey,
    }),
  );
}

const work = makeNote({ id: 'work', content: 'penguin plan', tags: ['work'], filePath: 'notes/work/plan.md' });
const home = makeNote({ id: 'home', content: 'penguin food', tags: ['home'], filePath: 'notes/home/food.md' });
const ids = (notes: Note[]) => notes.map((note) => note.id);

describe('useNotesListFilters', () => {
  beforeEach(() => AsyncStorage.clear());

  it('keeps to the chosen folder while searching', () => {
    const { result } = renderFilters([work, home], 'penguin');
    expect(ids(result.current.displayNotes).sort()).toEqual(['home', 'work']);

    act(() => result.current.handleSelectFolder('notes/work'));

    expect(ids(result.current.displayNotes)).toEqual(['work']);
    expect(result.current.searchMatchCount).toBe(1);
  });

  it('applies filter changes made one after the other', () => {
    const { result } = renderFilters([work, home]);
    act(() => result.current.handleToggleTag('home'));

    act(() => {
      result.current.handleClearFilters();
      result.current.handleSelectRepoFolder(null, 'notes/work');
    });

    expect(result.current.filters).toMatchObject({ selectedFolder: 'notes/work', selectedTags: [] });
    expect(ids(result.current.displayNotes)).toEqual(['work']);
  });

  it('keeps a tag selected that was cleared and chosen again', () => {
    const { result } = renderFilters([work, home]);
    act(() => result.current.handleToggleTag('home'));

    act(() => {
      result.current.handleClearFilters();
      result.current.handleToggleTag('home');
    });

    expect(result.current.filters.selectedTags).toEqual(['home']);
  });

  it('restores saved filters', async () => {
    await AsyncStorage.setItem('filters', JSON.stringify({ selectedTags: ['home'] }));
    const { result } = renderFilters([work, home], '', 'filters');
    await waitFor(() => expect(result.current.filters.selectedTags).toEqual(['home']));
  });

  it('does not replace a filter chosen while the saved ones were loading', async () => {
    await AsyncStorage.setItem('filters', JSON.stringify({ selectedTags: ['home'] }));
    const { result } = renderFilters([work, home], '', 'filters');

    act(() => result.current.handleToggleTag('work'));
    await act(async () => {});

    expect(result.current.filters.selectedTags).toEqual(['work']);
  });

  it('sorts pinned notes first', () => {
    const pinned = makeNote({ id: 'pinned', isPinned: true, updatedAt: 1 });
    const recent = makeNote({ id: 'recent', updatedAt: 2 });
    const { result } = renderFilters([recent, pinned]);
    expect(ids(result.current.displayNotes)).toEqual(['pinned', 'recent']);
  });

  it('counts matches only during a search', () => {
    expect(renderFilters([work], ' ').result.current).toMatchObject({ hasActiveSearch: false, searchMatchCount: 0 });
    expect(renderFilters([work], 'plan').result.current).toMatchObject({ hasActiveSearch: true, searchMatchCount: 1 });
  });
});
