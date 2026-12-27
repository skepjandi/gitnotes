import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_TOKENS, SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return { useTheme: () => SAFE_DEFAULT_THEME, useTokens: () => SAFE_DEFAULT_TOKENS };
});

jest.mock('@expo/vector-icons', () => {
  const { View } = jest.requireActual('react-native');
  return { Ionicons: () => <View /> };
});

jest.mock('@/components/GitContextPicker', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/TagInput', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/MarkdownToolbar', () => ({ MarkdownToolbar: () => null }));
jest.mock('@/utils/haptics', () => ({ HapticService: { light: jest.fn(), selection: jest.fn() } }));
jest.mock('@/utils/noteTagSupport', () => ({ canPersistNoteTags: () => false }));
jest.mock('@/components/editor/editorShared', () => ({ FORMAT_OPTIONS: [] }));

let reportCaret: (bottom: number) => void = () => undefined;
let beforeReplaceText: () => number = () => 0;
jest.mock('@/components/MarkdownEditor', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ onCaretBottomChange, onBeforeReplaceText }: { onCaretBottomChange: (bottom: number) => void; onBeforeReplaceText: () => number }) => {
      reportCaret = onCaretBottomChange;
      beforeReplaceText = onBeforeReplaceText;
      return <View testID="body" />;
    },
  };
});

const RN = jest.requireMock('react-native');
const scrollTo = jest.fn();
const keyboardListeners = new Map<string, () => void>();

class MockScrollView extends React.Component<Record<string, unknown>> {
  scrollTo = scrollTo;
  render() {
    const { children, ...props } = this.props;
    return <RN.View {...props}>{children}</RN.View>;
  }
}

const originalScrollView = RN.ScrollView;
const originalKeyboard = RN.Keyboard;
const originalOS = RN.Platform.OS;

beforeAll(() => {
  RN.ScrollView = MockScrollView;
  RN.Keyboard = {
    isVisible: () => false,
    addListener: (event: string, cb: () => void) => {
      keyboardListeners.set(event, cb);
      return { remove: () => keyboardListeners.delete(event) };
    },
  };
});

afterAll(() => {
  RN.ScrollView = originalScrollView;
  RN.Keyboard = originalKeyboard;
  RN.Platform.OS = originalOS;
});

beforeEach(() => {
  scrollTo.mockClear();
  keyboardListeners.clear();
});

import { NoteEditorForm } from '@/components/editor/NoteEditorForm';

const props = {
  title: 't',
  noteFormat: 'markdown' as const,
  tags: [],
  canvasJsonRefs: [],
  content: '',
  placeholder: '',
  onRepoChange: jest.fn(),
  onTitleChange: jest.fn(),
  onOpenFolderDialog: jest.fn(),
  onNoteFormatChange: jest.fn(),
  onTagsChange: jest.fn(),
  onEditCanvasJson: jest.fn(),
  onContentChange: jest.fn(),
};

function layout(node: ReturnType<typeof screen.getByTestId>, height: number) {
  fireEvent(node, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
}

function renderForm() {
  const utils = render(<NoteEditorForm {...props} />);
  const scroll = utils.UNSAFE_getByType(MockScrollView);
  return { ...utils, scroll: scroll.parent!.findByProps({ keyboardShouldPersistTaps: 'handled' }) };
}

describe('NoteEditorForm caret visibility', () => {
  it('scrolls down by exactly the hidden amount (plus margin) when the caret is below the viewport', () => {
    const { scroll } = renderForm();
    layout(scroll, 400);
    scrollTo.mockClear();

    act(() => reportCaret(500));

    expect(scrollTo).toHaveBeenCalledWith({ y: 500 + 24 - 400, animated: false });
  });

  it('does not scroll while the caret is inside the viewport', () => {
    const { scroll } = renderForm();
    layout(scroll, 400);

    act(() => reportCaret(300));

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('does not scroll before the viewport has been measured', () => {
    renderForm();
    act(() => reportCaret(900));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('smoothly re-reveals the caret when the keyboard shrinks the viewport', () => {
    const { scroll } = renderForm();
    layout(scroll, 600);
    act(() => reportCaret(500));
    expect(scrollTo).not.toHaveBeenCalled();

    layout(scroll, 300);

    expect(scrollTo).toHaveBeenCalledWith({ y: 500 + 24 - 300, animated: true });
  });

  it('does not scroll when the viewport grows back after the keyboard closes', () => {
    const { scroll } = renderForm();
    layout(scroll, 300);
    act(() => reportCaret(100));
    scrollTo.mockClear();

    layout(scroll, 600);

    expect(scrollTo).not.toHaveBeenCalled();
  });
});

describe('NoteEditorForm native scroll while text is replaced', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const scrollsToCaret = (utils: ReturnType<typeof renderForm>) =>
    utils.UNSAFE_getByType(MockScrollView).props.scrollsChildToFocus;

  it('is off from the moment the toolbar is touched until the new text has settled', () => {
    const utils = renderForm();
    expect(scrollsToCaret(utils)).toBe(true);

    fireEvent(screen.getByTestId('note-editor-form.toolbar.sticky'), 'touchStart');
    expect(scrollsToCaret(utils)).toBe(false);

    act(() => { jest.advanceTimersByTime(5000); });
    expect(scrollsToCaret(utils)).toBe(true);
  });

  it('stays off when another replacement follows', () => {
    const utils = renderForm();
    act(() => { beforeReplaceText(); });
    act(() => { jest.advanceTimersByTime(900); });
    act(() => { beforeReplaceText(); });
    act(() => { jest.advanceTimersByTime(900); });
    expect(scrollsToCaret(utils)).toBe(false);
  });
});

describe('NoteEditorForm wait before replacing text', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    RN.Platform.OS = originalOS;
  });

  const waitNow = () => {
    let wait = -1;
    act(() => { wait = beforeReplaceText(); });
    return wait;
  };

  it('is needed on Android when nothing was touched first, as with a screen reader', () => {
    RN.Platform.OS = 'android';
    renderForm();
    expect(waitNow()).toBeGreaterThan(0);
    act(() => { jest.advanceTimersByTime(5000); });
    expect(waitNow()).toBeGreaterThan(0);
  });

  it('is not needed once a toolbar touch has had time to take effect', () => {
    RN.Platform.OS = 'android';
    renderForm();
    fireEvent(screen.getByTestId('note-editor-form.toolbar.sticky'), 'touchStart');
    act(() => { jest.advanceTimersByTime(150); });
    expect(waitNow()).toBe(0);
  });

  it('is never needed on iOS', () => {
    RN.Platform.OS = 'ios';
    renderForm();
    expect(waitNow()).toBe(0);
  });
});

describe('NoteEditorForm Android toolbar lift', () => {
  const liftStyle = { paddingTop: 4, paddingBottom: 16 };

  function toolbarStyle() {
    const style = screen.getByTestId('note-editor-form.toolbar.sticky').props.style;
    return Object.assign({}, ...[style].flat(Infinity).filter(Boolean));
  }

  it('lifts the toolbar off the gesture bar only while the keyboard is hidden', () => {
    RN.Platform.OS = 'android';
    render(<NoteEditorForm {...props} />);
    expect(toolbarStyle()).toMatchObject(liftStyle);

    act(() => keyboardListeners.get('keyboardDidShow')!());
    expect(toolbarStyle()).not.toHaveProperty('paddingBottom');

    act(() => keyboardListeners.get('keyboardDidHide')!());
    expect(toolbarStyle()).toMatchObject(liftStyle);
  });
});
