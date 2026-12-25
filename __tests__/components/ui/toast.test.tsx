import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';

import { ToastHost, showToast } from '@/components/ui/toast';

jest.mock('@/contexts/ThemeContext', () => ({
  useTokens: () => ({ colors: {}, radii: {}, spacing: {}, type: {} }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0 }) }));

describe('showToast', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows the latest message and removes it after its time', () => {
    const { getByText, queryByText } = render(<ToastHost />);
    act(() => showToast({ action: 'success', title: 'Committed', duration: 1000 }));
    act(() => jest.advanceTimersByTime(900));
    act(() => showToast({ action: 'error', title: 'Push failed', description: 'offline', duration: 1000 }));

    expect(queryByText('Committed')).toBeNull();
    act(() => jest.advanceTimersByTime(900));
    expect(getByText('offline')).toBeTruthy();
    act(() => jest.advanceTimersByTime(200));
    expect(queryByText('Push failed')).toBeNull();
  });

  it('closes on tap', () => {
    const { getByTestId, queryByTestId } = render(<ToastHost />);
    act(() => showToast({ action: 'error', title: 'Push failed' }));
    fireEvent.press(getByTestId('toast'));
    expect(queryByTestId('toast')).toBeNull();
  });
});
