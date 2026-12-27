import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent, TextInputContentSizeChangeEvent, TextInputSelectionChangeEvent } from 'react-native';

import { anchorCaretToTouch, estimateCaretBottom, type CaretAnchor } from '../utils/caretPosition';
import type { Selection } from '../utils/markdownFormatting';

// The selection event of a tap can arrive after the finger is lifted.
const TAP_SETTLE_MS = 500;

interface CaretTrackerOptions {
  text: string;
  fontSize: number;
  lineHeight: number;
  padding: number;
  /** The input's `minHeight`, below which it can be taller than its text. */
  minHeight?: number;
  /** Receives the caret line's bottom edge in px, relative to the input's top. */
  onCaretBottomChange: (bottom: number) => void;
}

/**
 * Follows the caret of a multiline TextInput that grows with its content.
 * A caret placed by touch is where the finger is; anything else is estimated
 * from the last touched position.
 */
export function useCaretTracker({ text, fontSize, lineHeight, padding, minHeight = 0, onCaretBottomChange }: CaretTrackerOptions) {
  const textRef = useRef(text);
  textRef.current = text;
  const selectionRef = useRef<Selection>({ start: 0, end: 0 });
  const layoutHeight = useRef(0);
  const reportedHeight = useRef(0);
  const width = useRef(0);
  const anchor = useRef<CaretAnchor | null>(null);
  const touch = useRef<{ y: number; validUntil: number } | null>(null);

  const layoutAt = useCallback(
    (caret: number) => ({
      text: textRef.current,
      caret,
      // iOS first reports a guessed content height for long text, hundreds of px
      // off until the first edit. The layout height is always measured.
      contentHeight: layoutHeight.current > minHeight ? layoutHeight.current : reportedHeight.current,
      width: width.current,
      fontSize,
      lineHeight,
      padding,
    }),
    [fontSize, lineHeight, minHeight, padding],
  );

  const reportCaret = useCallback(() => {
    const bottom = estimateCaretBottom(layoutAt(selectionRef.current.end), anchor.current);
    if (bottom !== null) onCaretBottomChange(bottom);
  }, [layoutAt, onCaretBottomChange]);

  useEffect(() => {
    touch.current = null;
    reportCaret();
  }, [text, reportCaret]);

  const inputHandlers = useMemo(() => {
    const holdTouch = (event: GestureResponderEvent) => {
      touch.current = { y: event.nativeEvent.locationY, validUntil: Infinity };
    };
    return {
      onTouchStart: holdTouch,
      onTouchMove: holdTouch,
      onTouchEnd: () => {
        if (touch.current) touch.current.validUntil = Date.now() + TAP_SETTLE_MS;
      },
      onTouchCancel: () => {
        touch.current = null;
      },
      onLayout: (event: LayoutChangeEvent) => {
        if (event.nativeEvent.layout.width !== width.current) anchor.current = null;
        width.current = event.nativeEvent.layout.width;
        layoutHeight.current = event.nativeEvent.layout.height;
        reportCaret();
      },
      onContentSizeChange: (event: TextInputContentSizeChangeEvent) => {
        reportedHeight.current = event.nativeEvent.contentSize.height;
        reportCaret();
      },
      onSelectionChange: (event: TextInputSelectionChangeEvent) => {
        const { start, end } = event.nativeEvent.selection;
        const movedEdge = end !== selectionRef.current.end ? end : start;
        selectionRef.current = { start, end };

        const touched = touch.current && Date.now() <= touch.current.validUntil
          ? anchorCaretToTouch(layoutAt(movedEdge), touch.current.y)
          : null;
        if (touched) {
          anchor.current = touched.anchor;
          onCaretBottomChange(touched.bottom);
        } else {
          reportCaret();
        }
      },
    };
  }, [layoutAt, onCaretBottomChange, reportCaret]);

  return { selectionRef, inputHandlers };
}
