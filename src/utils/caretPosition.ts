// Average glyph width relative to font size for proportional body text.
const AVERAGE_GLYPH_WIDTH_RATIO = 0.55;

export interface CaretTextLayout {
  text: string;
  caret: number;
  /** Measured height of the whole text content, padding included. */
  contentHeight: number;
  /** Width of the input, padding included. */
  width: number;
  fontSize: number;
  lineHeight: number;
  padding: number;
}

/**
 * A text position whose place on screen is known. Stored relative to the end of
 * the content, so it stays exact while text is typed or removed at the caret.
 */
export interface CaretAnchor {
  linesBelow: number;
  heightBelow: number;
}

function visualLineCount(length: number, charsPerLine: number): number {
  return Math.max(1, Math.ceil(length / charsPerLine));
}

function measureLines({ text, caret, contentHeight, width, fontSize, lineHeight, padding }: CaretTextLayout) {
  const charsPerLine = Math.max(
    1,
    Math.floor((width - padding * 2) / (fontSize * AVERAGE_GLYPH_WIDTH_RATIO)),
  );

  let total = 0;
  let throughCaret: number | null = null;
  let offset = 0;
  while (offset <= text.length) {
    const newline = text.indexOf('\n', offset);
    const lineEnd = newline === -1 ? text.length : newline;
    if (throughCaret === null && caret <= lineEnd) {
      throughCaret = total + visualLineCount(caret - offset, charsPerLine);
    }
    total += visualLineCount(lineEnd - offset, charsPerLine);
    offset = lineEnd + 1;
  }

  return {
    linesBelow: total - (throughCaret ?? total),
    linePx: Math.max(contentHeight - padding * 2, lineHeight) / total,
  };
}

/** Ties the caret to the point the user touched, `touchY` px below the input's top. */
export function anchorCaretToTouch(layout: CaretTextLayout, touchY: number): { anchor: CaretAnchor; bottom: number } | null {
  if (layout.contentHeight <= 0) return null;
  const { linesBelow, linePx } = measureLines(layout);
  const bottom = Math.min(touchY + linePx / 2, layout.contentHeight - layout.padding);
  return { anchor: { linesBelow, heightBelow: layout.contentHeight - bottom }, bottom };
}

/**
 * Estimates the bottom edge (px, relative to the input's top) of the line that
 * holds the caret. React Native does not expose per-line geometry for a
 * multiline TextInput, so wrapped lines are guessed from glyph width. The error
 * grows with the distance from a known position — a whole screen in a long note —
 * so pass the last touched position as `anchor`; without one, the end of the
 * text is used.
 */
export function estimateCaretBottom(layout: CaretTextLayout, anchor?: CaretAnchor | null): number | null {
  const { text, caret, contentHeight, padding } = layout;
  if (contentHeight <= 0) return null;
  const textBottom = contentHeight - padding;
  if (caret >= text.length) return textBottom;

  const { linesBelow, linePx } = measureLines(layout);
  const { linesBelow: anchorLines, heightBelow } = anchor ?? { linesBelow: 0, heightBelow: padding };
  const bottom = contentHeight - heightBelow - (linesBelow - anchorLines) * linePx;
  return Math.min(Math.max(bottom, padding + linePx), textBottom);
}
