import React from 'react';
import { Alert } from 'react-native';
import axios from 'axios';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { ProviderConfigModal } from '@/components/ai/ProviderConfigModal';

const mockAddProvider = jest.fn(async () => undefined);

jest.mock('axios');
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: {} }),
  useTokens: () => ({ spacing: {} }),
}));
jest.mock('@/components/ui', () => ({
  Group: ({ children }: { children: React.ReactNode }) => children,
  GroupRow: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/stores/aiStore', () => ({ useAIStore: { getState: () => ({ addProvider: mockAddProvider }) } }));

describe('ProviderConfigModal', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const get = jest.mocked(axios.get);

  beforeEach(() => jest.clearAllMocks());
  afterAll(() => alert.mockRestore());

  async function fillAndPress(button: 'save' | 'test-connection') {
    const onClose = jest.fn();
    const screen = render(<ProviderConfigModal visible onClose={onClose} />);
    fireEvent.changeText(screen.getByTestId('provider-config.input.name'), 'Local');
    fireEvent.changeText(screen.getByTestId('provider-config.input.base-url'), 'https://ai.example/v1');
    await act(async () => fireEvent.press(screen.getByTestId(`provider-config-modal.button.${button}`)));
    return { ...screen, onClose };
  }

  it('loads the models when saving without a connection test', async () => {
    get.mockResolvedValue({ data: { data: [{ id: 'llama3' }] } });
    const { onClose } = await fillAndPress('save');

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(get).toHaveBeenCalledWith('https://ai.example/v1/models', expect.objectContaining({ headers: {} }));
    const [saved] = mockAddProvider.mock.calls[0] as unknown as [{ id: string; models: unknown[] }];
    expect(saved.models).toEqual([expect.objectContaining({ id: 'llama3', providerId: saved.id })]);
  });

  it('does not load them again after a connection test', async () => {
    get.mockResolvedValue({ data: [{ id: 'llama3' }] });
    const { getByTestId, onClose } = await fillAndPress('test-connection');
    expect(alert).toHaveBeenCalledWith('Success', 'Connected and discovered 1 models.');

    await act(async () => fireEvent.press(getByTestId('provider-config-modal.button.save')));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('says why a provider without models is not saved', async () => {
    get.mockRejectedValue(new Error('Network Error'));
    const { onClose } = await fillAndPress('save');

    await waitFor(() => expect(alert).toHaveBeenCalledWith('Connection Failed', expect.stringContaining('Network Error')));
    expect(mockAddProvider).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
