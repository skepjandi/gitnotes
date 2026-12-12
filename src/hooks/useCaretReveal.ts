import { useCallback, useRef } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView } from 'react-native';

const DEFAULT_CARET_MARGIN = 24;

/**
 * Keeps a multiline input's caret line above the keyboard. When the caret falls
 * below the visible area of the surrounding ScrollView — because the keyboard
 * shrank the viewport or the user typed past the fold — it scrolls just enough
 * to bring the caret back. `setCaretBottom` takes the caret's bottom edge in
 * the ScrollView's content coordinates.
 */
export function useCaretReveal(margin: number = DEFAULT_CARET_MARGIN) {
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const viewportHeight = useRef(0);
  const caretBottom = useRef<number | null>(null);

  const reveal = useCallback(
    (animated: boolean) => {
      if (caretBottom.current === null || viewportHeight.current <= 0) return;
      const absoluteBottom = caretBottom.current + margin;
      const visibleBottom = scrollY.current + viewportHeight.current;
      if (absoluteBottom > visibleBottom) {
        scrollRef.current?.scrollTo({ y: scrollY.current + (absoluteBottom - visibleBottom), animated });
      }
    },
    [margin],
  );

  const setCaretBottom = useCallback(
    (bottom: number) => {
      caretBottom.current = bottom;
      reveal(false);
    },
    [reveal],
  );

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const previous = viewportHeight.current;
      viewportHeight.current = event.nativeEvent.layout.height;
      if (previous > 0 && viewportHeight.current < previous) reveal(true);
    },
    [reveal],
  );

  return { scrollRef, scrollHandlers: { onScroll, onLayout, scrollEventThrottle: 16 }, setCaretBottom };
}
