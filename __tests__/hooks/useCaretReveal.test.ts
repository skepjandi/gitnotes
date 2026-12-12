import { act, renderHook } from '@testing-library/react-native';

import { useCaretReveal } from '../../src/hooks/useCaretReveal';

function setup() {
  const hook = renderHook(() => useCaretReveal(24));
  const scrollTo = jest.fn();
  (hook.result.current.scrollRef as { current: unknown }).current = { scrollTo };
  const { onLayout, onScroll } = hook.result.current.scrollHandlers;
  return { hook, scrollTo, onLayout, onScroll };
}

const layout = (height: number) => ({ nativeEvent: { layout: { height } } }) as never;
const scrolled = (y: number) => ({ nativeEvent: { contentOffset: { y } } }) as never;

describe('useCaretReveal', () => {
  it('scrolls just enough to bring a caret below the fold above the viewport edge', () => {
    const { hook, scrollTo, onLayout, onScroll } = setup();
    act(() => {
      onLayout(layout(400));
      onScroll(scrolled(100));
      hook.result.current.setCaretBottom(600);
    });
    // visible bottom = 100 + 400 = 500; caret needs 600 + 24 = 624 → scroll by 124
    expect(scrollTo).toHaveBeenCalledWith({ y: 224, animated: false });
  });

  it('does not scroll while the caret is already visible', () => {
    const { hook, scrollTo, onLayout } = setup();
    act(() => {
      onLayout(layout(400));
      hook.result.current.setCaretBottom(200);
    });
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('reveals the caret when the keyboard shrinks the viewport', () => {
    const { hook, scrollTo, onLayout } = setup();
    act(() => {
      onLayout(layout(700));
      hook.result.current.setCaretBottom(500);
    });
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => onLayout(layout(300)));
    expect(scrollTo).toHaveBeenCalledWith({ y: 224, animated: true });
  });

  it('waits for the first layout before scrolling', () => {
    const { hook, scrollTo } = setup();
    act(() => hook.result.current.setCaretBottom(900));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
