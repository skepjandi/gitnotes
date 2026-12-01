import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return { useTheme: () => SAFE_DEFAULT_THEME };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/components/TextSearchBar', () => ({ TextSearchBar: () => null }));
jest.mock('@/components/UndoRedoButtons', () => ({ UndoRedoButtons: () => null }));
jest.mock('@/components/MarkdownToolbar', () => ({ MarkdownToolbar: () => null }));
jest.mock('@/hooks/useHardWrap', () => ({ useHardWrap: () => ({ hardWrapEnabled: false, toggleHardWrap: jest.fn() }) }));

import MarkdownEditor from '@/components/MarkdownEditor';

function setup(content: string) {
  const onCaret = jest.fn();
  render(<MarkdownEditor content={content} onContentChange={jest.fn()} onCaretBottomChange={onCaret} inputTestID="input" showToolbar={false} />);
  const input = screen.getByTestId('input');
  fireEvent(input, 'layout', { nativeEvent: { layout: { x: 0, y: 40, width: 360, height: 300 } } });
  return { input, onCaret };
}

const contentSize = (height: number) => ({ nativeEvent: { contentSize: { width: 360, height } } });
const selection = (start: number, end = start) => ({ nativeEvent: { selection: { start, end } } });

describe('MarkdownEditor caret reporting', () => {
  it('reports nothing until the content has been measured', () => {
    const { input, onCaret } = setup('one\ntwo');
    onCaret.mockClear();
    fireEvent(input, 'selectionChange', selection(7));
    expect(onCaret).not.toHaveBeenCalled();
  });

  it('reports the end-of-text caret relative to the editor, offset by the input position', () => {
    const { input, onCaret } = setup('one\ntwo');
    fireEvent(input, 'contentSizeChange', contentSize(80));
    fireEvent(input, 'selectionChange', selection(7));
    expect(onCaret).toHaveBeenLastCalledWith(40 + 80 - 16);
  });

  it('reports a mid-text caret above the end-of-text caret', () => {
    const { input, onCaret } = setup('one\ntwo\nthree\nfour');
    fireEvent(input, 'contentSizeChange', contentSize(4 * 24 + 32));
    fireEvent(input, 'selectionChange', selection(1));
    expect(onCaret).toHaveBeenLastCalledWith(40 + 16 + 24);
  });

  it('re-reports when the text grows', () => {
    const { input, onCaret } = setup('a');
    fireEvent(input, 'contentSizeChange', contentSize(56));
    fireEvent(input, 'selectionChange', selection(1));
    onCaret.mockClear();
    fireEvent(input, 'contentSizeChange', contentSize(80));
    expect(onCaret).toHaveBeenLastCalledWith(40 + 80 - 16);
  });
});
