import React from 'react';
import { act, fireEvent, render, waitFor, within } from '@testing-library/react-native';

import TemplateSelector from '@/components/TemplateSelector';
import type { NoteTemplate } from '@/services/TemplateService';
import { useTemplateStore } from '@/stores/templateStore';

jest.mock('@/stores/repoStore', () => ({ useRepoStore: { getState: () => ({ repositories: [] }) } }));
jest.mock('@/services/TemplateGitHubSyncService', () => ({}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: jest.fn() }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('@/hooks/useProGate', () => ({ useProGate: () => ({ isPro: true, openPaywall: jest.fn() }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/components/ui', () => ({ Modal: ({ children }: { children: React.ReactNode }) => children }));

const custom: NoteTemplate = {
  id: 'custom-1',
  name: 'Trip',
  icon: 'bulb-outline',
  description: '',
  tags: [],
  content: 'old',
  isCustom: true,
};

// The shared mock draws lists as empty views.
Object.assign(jest.requireMock('react-native'), {
  FlatList: ({ data, renderItem }: { data: NoteTemplate[]; renderItem: (row: { item: NoteTemplate }) => React.ReactNode }) =>
    data.map((item) => <React.Fragment key={item.id}>{renderItem({ item })}</React.Fragment>),
});

describe('TemplateSelector', () => {
  const loadTemplates = jest.fn(async () => undefined);
  beforeEach(() => useTemplateStore.setState({ customTemplates: [custom], pinnedIds: [], loadTemplates }));

  it('uses the current text of an edited template', async () => {
    const onSelect = jest.fn();
    const { getByText, getByPlaceholderText } = render(<TemplateSelector visible onClose={jest.fn()} onSelect={onSelect} />);
    await waitFor(() => expect(loadTemplates).toHaveBeenCalled());

    act(() => useTemplateStore.setState({ customTemplates: [{ ...custom, content: 'new' }] }));
    fireEvent.changeText(getByPlaceholderText('Search templates...'), 'trip');
    fireEvent.press(getByText('Trip'));

    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ content: 'new' }));
  });

  it('lists pinned templates first', () => {
    useTemplateStore.setState({ pinnedIds: ['bug-report'] });
    const { getAllByTestId } = render(<TemplateSelector visible onClose={jest.fn()} onSelect={jest.fn()} />);
    const first = getAllByTestId('template-selector.picker.select')[0];
    expect(within(first).getByText('Bug Report')).toBeTruthy();
  });
});
