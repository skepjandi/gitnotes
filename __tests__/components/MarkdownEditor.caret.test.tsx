import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return { useTheme: () => SAFE_DEFAULT_THEME };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/components/TextSearchBar', () => ({ TextSearchBar: () => null }));
jest.mock('@/components/UndoRedoButtons', () => ({ UndoRedoButtons: () => null }));
jest.mock('@/components/MarkdownToolbar', () => ({ MarkdownToolbar: () => null }));
jest.mock('@/hooks/useHardWrap', () => ({ useHardWrap: () => ({ hardWrapEnabled: false, toggleHardWrap: jest.fn() }) }));

import MarkdownEditor, { type MarkdownEditorHandle } from '@/components/MarkdownEditor';
import type { FormatAction } from '@/utils/markdownFormatting';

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

describe('MarkdownEditor in a long note', () => {
  // Paragraphs first, short lines after: glyph-width guesses are off by many lines in between.
  const paragraph = 'lorem ipsum dolor sit amet '.repeat(12).trim();
  const longNote = [...Array.from({ length: 40 }, () => paragraph), ...Array.from({ length: 250 }, (_, i) => `- item ${i}`)].join('\n');
  const CONTENT_HEIGHT = 15000;
  const TOUCH_Y = 6000;
  const LINE = 24;
  const touch = (locationY: number) => ({ nativeEvent: { locationY } });
  const caretAt = longNote.indexOf('- item 100') + 3;

  const inputLayout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });

  function setupLongNote() {
    const onCaret = jest.fn();
    const setSelection = jest.fn();
    const editor = React.createRef<MarkdownEditorHandle>();
    render(
      <MarkdownEditor ref={editor} content={longNote} onContentChange={jest.fn()} onCaretBottomChange={onCaret} inputTestID="input" showToolbar={false} />,
      { createNodeMock: (element) => (element.type === 'TextInput' ? { setSelection } : null) },
    );
    const input = screen.getByTestId('input');
    fireEvent(input, 'layout', inputLayout(CONTENT_HEIGHT));
    // iOS reports a guessed height for long text until the first edit.
    fireEvent(input, 'contentSizeChange', contentSize(CONTENT_HEIGHT - 608));
    return { input, onCaret, setSelection, editor };
  }

  const lastBottom = (onCaret: jest.Mock) => onCaret.mock.calls[onCaret.mock.calls.length - 1][0] as number;

  function tap(input: ReturnType<typeof screen.getByTestId>, y: number, start: number, end = start) {
    fireEvent(input, 'touchStart', touch(y));
    fireEvent(input, 'touchEnd', touch(y));
    fireEvent(input, 'selectionChange', selection(start, end));
  }

  afterEach(() => jest.restoreAllMocks());

  it('reports a tapped caret where the finger is', () => {
    const { input, onCaret } = setupLongNote();
    tap(input, TOUCH_Y, caretAt);
    expect(Math.abs(lastBottom(onCaret) - TOUCH_Y)).toBeLessThanOrEqual(LINE);
  });

  it('never reports the end of the text when focusing first emits the old selection', () => {
    const { input, onCaret } = setupLongNote();
    onCaret.mockClear();
    fireEvent(input, 'touchStart', touch(TOUCH_Y));
    fireEvent(input, 'touchEnd', touch(TOUCH_Y));
    fireEvent(input, 'selectionChange', selection(longNote.length));
    fireEvent(input, 'selectionChange', selection(caretAt));
    for (const [bottom] of onCaret.mock.calls) expect(Math.abs(bottom - TOUCH_Y)).toBeLessThanOrEqual(LINE);
  });

  it('follows typed lines by the exact growth of the content', () => {
    const { input, onCaret } = setupLongNote();
    tap(input, TOUCH_Y, caretAt);
    const before = lastBottom(onCaret);
    const typed = '\n'.repeat(30);
    fireEvent.changeText(input, longNote.slice(0, caretAt) + typed + longNote.slice(caretAt));
    fireEvent(input, 'selectionChange', selection(caretAt + typed.length));
    fireEvent(input, 'layout', inputLayout(CONTENT_HEIGHT + 30 * LINE));
    fireEvent(input, 'contentSizeChange', contentSize(CONTENT_HEIGHT + 30 * LINE));
    expect(lastBottom(onCaret)).toBeCloseTo(before + 30 * LINE, 5);
  });

  it('does not pin a later caret move to an old tap', () => {
    const { input, onCaret } = setupLongNote();
    const now = jest.spyOn(Date, 'now').mockReturnValue(1000);
    tap(input, TOUCH_Y, caretAt);
    now.mockReturnValue(5000);
    fireEvent(input, 'selectionChange', selection(longNote.indexOf('- item 120')));
    expect(lastBottom(onCaret)).toBeGreaterThan(TOUCH_Y + 15 * LINE);
  });

  it('ignores a touch that turned into a scroll', () => {
    const { input, onCaret } = setupLongNote();
    fireEvent(input, 'touchStart', touch(100));
    fireEvent(input, 'touchCancel', touch(100));
    fireEvent(input, 'selectionChange', selection(longNote.length));
    expect(lastBottom(onCaret)).toBe(CONTENT_HEIGHT - 16);
  });

  it('keeps a formatted word in place and selected', () => {
    const { input, onCaret, setSelection, editor } = setupLongNote();
    const start = longNote.indexOf('item 100');
    tap(input, TOUCH_Y, start, start + 4);
    act(() => editor.current!.applyFormat({ type: 'wrap', before: '**', after: '**' }));

    expect(screen.getByTestId('input').props.value.slice(start, start + 8)).toBe('**item**');
    expect(setSelection).toHaveBeenLastCalledWith(start, start + 8);
    expect(Math.abs(lastBottom(onCaret) - TOUCH_Y)).toBeLessThanOrEqual(LINE);
  });
});

describe('MarkdownEditor toolbar formatting', () => {
  const bold = { type: 'wrap', before: '**', after: '**' } as const;
  const italic = { type: 'wrap', before: '*', after: '*' } as const;
  const heading = { type: 'line', before: '# ' } as const;

  function setupFormat(content: string, start: number, end = start) {
    const setSelection = jest.fn();
    const editor = React.createRef<MarkdownEditorHandle>();
    render(
      <MarkdownEditor ref={editor} content={content} onContentChange={jest.fn()} inputTestID="input" showToolbar={false} />,
      { createNodeMock: (element) => (element.type === 'TextInput' ? { setSelection } : null) },
    );
    fireEvent(screen.getByTestId('input'), 'selectionChange', selection(start, end));
    const apply = (action: FormatAction) => {
      act(() => editor.current!.applyFormat(action));
      return { value: screen.getByTestId('input').props.value, selection: setSelection.mock.calls[setSelection.mock.calls.length - 1] };
    };
    return apply;
  }

  it('stacks and removes bold and italic on the same word', () => {
    const apply = setupFormat('a word b', 2, 6);
    expect(apply(bold).value).toBe('a **word** b');
    expect(apply(italic).value).toBe('a ***word*** b');
    expect(apply(bold).value).toBe('a *word* b');
    expect(apply(italic)).toEqual({ value: 'a word b', selection: [2, 6] });
  });

  it('puts the caret between the markers when nothing is selected', () => {
    expect(setupFormat('ab', 1)(bold)).toEqual({ value: 'a****b', selection: [3, 3] });
  });

  it('moves the selection along with a line prefix', () => {
    const apply = setupFormat('one\ntwo', 5, 7);
    expect(apply(heading)).toEqual({ value: 'one\n# two', selection: [7, 9] });
    expect(apply(heading)).toEqual({ value: 'one\ntwo', selection: [5, 7] });
  });

  it('keeps the caret on its line when removing a prefix it sits in', () => {
    expect(setupFormat('one\n# two', 5)(heading)).toEqual({ value: 'one\ntwo', selection: [4, 4] });
  });
});

describe('MarkdownEditor delayed replacement', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('waits as long as asked, then formats what is there by then, in order', () => {
    const editor = React.createRef<MarkdownEditorHandle>();
    render(<MarkdownEditor ref={editor} content="a word b" onContentChange={jest.fn()} onBeforeReplaceText={() => 100} inputTestID="input" showToolbar={false} />);
    const input = screen.getByTestId('input');
    fireEvent(input, 'selectionChange', selection(2, 6));
    act(() => {
      editor.current!.applyFormat({ type: 'wrap', before: '**', after: '**' });
      editor.current!.applyFormat({ type: 'wrap', before: '*', after: '*' });
    });
    expect(screen.getByTestId('input').props.value).toBe('a word b');

    fireEvent.changeText(input, '- a word b');
    fireEvent(input, 'selectionChange', selection(4, 8));
    act(() => { jest.advanceTimersByTime(100); });
    expect(screen.getByTestId('input').props.value).toBe('- a ***word*** b');
  });
});
