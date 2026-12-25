import React from 'react';
import { TouchableOpacity, Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { SwipeableListItem } from '@/components/list/SwipeableListItem';

jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: { error: '#f00' } }) }));
jest.mock('@/utils/haptics', () => ({ HapticService: { selection: jest.fn() } }));

const onOpen = jest.fn();
const onToggleSelect = jest.fn();

function renderItem(selectionMode: boolean) {
  return render(
    <SwipeableListItem itemId="a" selected={false} selectionMode={selectionMode} onToggleSelect={onToggleSelect}>
      <TouchableOpacity onPress={onOpen}>
        <Text>Note A</Text>
      </TouchableOpacity>
    </SwipeableListItem>,
  );
}

describe('SwipeableListItem', () => {
  beforeEach(() => jest.clearAllMocks());

  it('opens the item outside selection mode', () => {
    fireEvent.press(renderItem(false).getByText('Note A'));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onToggleSelect).not.toHaveBeenCalled();
  });

  it('selects the item instead of opening it in selection mode', () => {
    fireEvent.press(renderItem(true).getByText('Note A'));
    expect(onToggleSelect).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });
});
