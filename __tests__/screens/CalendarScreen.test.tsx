import React from 'react';
import { render, within } from '@testing-library/react-native';
import CalendarScreen from '@/screens/CalendarScreen';
import { createNote, type Note } from '@/models/Note';

let mockNotes: Note[] = [];
jest.mock('@/contexts/NoteContext', () => ({ useNotes: () => ({ notes: mockNotes }) }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ params: { selectedDate: '2026-12-15T12:00:00' } }),
}));
jest.mock('@/components/ui/ScreenHeader', () => ({ ScreenHeader: () => null, useScreenHeaderHeight: () => 0 }));

describe('CalendarScreen', () => {
  it('puts every day under its weekday, also in the last week', () => {
    mockNotes = [];
    const { getAllByTestId } = render(<CalendarScreen />);
    const weeks = getAllByTestId('calendar.week').map((week) =>
      within(week)
        .getAllByLabelText(/day, /)
        .map((day) => String(day.props.accessibilityLabel).split(',')[0]),
    );

    expect(weeks).toHaveLength(5);
    for (const week of weeks) {
      expect(week).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
    }
  });

  it('marks days with an entry and previews its text, not its metadata', () => {
    mockNotes = [
      createNote({
        title: 'Journal 2026-12-24',
        folderPath: 'journals',
        content: '---\ntags: [journal]\n---\n\nWent for a walk',
      }),
    ];
    const { getByLabelText, getByText, queryByText } = render(<CalendarScreen />);

    expect(getByLabelText('Thursday, December 24, journal entry')).toBeTruthy();
    expect(getByText('Went for a walk')).toBeTruthy();
    expect(queryByText('---')).toBeNull();
  });
});
