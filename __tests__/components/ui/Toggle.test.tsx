import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { GroupRow } from '@/components/ui/Group';
import { Toggle } from '@/components/ui/Toggle';

describe('Toggle for screen readers', () => {
  it('is a named switch that says whether it is on', () => {
    const onValueChange = jest.fn();
    const { getByTestId, rerender } = render(
      <Toggle testID="sync" accessibilityLabel="Pause sync" value={false} onValueChange={onValueChange} />,
    );
    expect(getByTestId('sync').props).toMatchObject({
      accessibilityRole: 'switch',
      accessibilityLabel: 'Pause sync',
      accessibilityState: { checked: false, disabled: false },
    });

    fireEvent.press(getByTestId('sync'));
    expect(onValueChange).toHaveBeenCalledWith(true);

    rerender(<Toggle testID="sync" accessibilityLabel="Pause sync" value disabled onValueChange={onValueChange} />);
    expect(getByTestId('sync').props.accessibilityState).toEqual({ checked: true, disabled: true });
  });
});

describe('GroupRow', () => {
  it('is a button only when it does something', () => {
    const { getByTestId, queryByTestId } = render(
      <>
        <GroupRow testID="action" onPress={jest.fn()}>
          <Text>Clear</Text>
        </GroupRow>
        <GroupRow testID="plain">
          <Text>Version</Text>
        </GroupRow>
      </>,
    );
    expect(getByTestId('action').props.accessibilityRole).toBe('button');
    expect(queryByTestId('plain')?.props.accessibilityRole).toBeUndefined();
  });
});
