import { Alert } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useNotesListNoteActions } from '@/components/notes/useNotesListNoteActions';
import { createNote } from '@/models/Note';

jest.mock('@/services/ShareService', () => ({ ShareService: {} }));
jest.mock('@/stores/noteStore', () => ({ useNoteStore: jest.fn(() => jest.fn()) }));

type Args = Parameters<typeof useNotesListNoteActions>[0];

describe('deleting a note from its menu', () => {
  it('asks first and deletes only when confirmed', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const deleteNote = jest.fn(async () => true);
    const { result } = renderHook(() =>
      useNotesListNoteActions({
        deleteNote,
        setIsDeleting: jest.fn(),
        setLongPressedNote: jest.fn(),
      } as unknown as Args),
    );
    const note = createNote({ title: 'Plan', content: '' });

    result.current.confirmDeleteNote(note);
    const [cancel, confirm] = alert.mock.calls[0][2]!;
    expect(cancel).toMatchObject({ style: 'cancel' });
    expect(deleteNote).not.toHaveBeenCalled();

    await act(async () => confirm.onPress!());
    expect(deleteNote).toHaveBeenCalledWith(note.id);
  });
});
