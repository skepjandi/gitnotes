import React from 'react';
import { TextInput } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import HexColorPickerModal from '../../src/components/HexColorPickerModal';

type PickerProps = { onCompleteJS: (color: { hex: string }) => void; children: React.ReactNode };

let mockPicker: PickerProps;

jest.mock('reanimated-color-picker', () => ({
  __esModule: true,
  default: (props: PickerProps) => {
    mockPicker = props;
    return props.children;
  },
  Panel1: () => null,
  HueSlider: () => null,
  Preview: () => null,
  InputWidget: () => null,
}));

const focusedInput = jest.fn();

function open() {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  const utils = render(
    <HexColorPickerModal visible initialColor="#0a84ff" onSelect={onSelect} onClose={onClose} />,
  );
  return { ...utils, onSelect, onClose };
}

describe('HexColorPickerModal', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    focusedInput.mockReset().mockReturnValue(null);
    Object.assign(TextInput, { State: { currentlyFocusedInput: focusedInput } });
  });
  afterEach(() => jest.useRealTimers());

  it('applies a typed value when Done is tapped while the field is focused', () => {
    // The picker only reports a typed value after its field has lost focus.
    const blur = () => setTimeout(() => mockPicker.onCompleteJS({ hex: '#0a0a0a' }), 30);
    focusedInput.mockReturnValue({ blur });
    const { getByTestId, onSelect, onClose } = open();

    fireEvent.press(getByTestId('hex-color-picker-confirm'));
    fireEvent.press(getByTestId('hex-color-picker-confirm'));
    act(() => jest.runAllTimers());

    expect(onSelect.mock.calls).toEqual([['#0a0a0a']]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('applies the picked colour at once when nothing is being typed', () => {
    const { getByTestId, onSelect } = open();
    act(() => mockPicker.onCompleteJS({ hex: '#123456' }));

    fireEvent.press(getByTestId('hex-color-picker-confirm'));

    expect(onSelect.mock.calls).toEqual([['#123456']]);
  });
});
