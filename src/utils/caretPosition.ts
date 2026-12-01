// Average glyph width relative to font size for proportional body text.
const AVERAGE_GLYPH_WIDTH_RATIO = 0.55;

export interface CaretEstimateInput {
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

function visualLineCount(length: number, charsPerLine: number): number {
  return Math.max(1, Math.ceil(length / charsPerLine));
}

/**
 * Estimates the bottom edge (px, relative to the input's top) of the line that
 * holds the caret. React Native does not expose per-line geometry for a
 * multiline TextInput, so wrapped lines are estimated from glyph width and the
 * result is normalised to the measured content height — errors cancel at both
 * ends and stay small in between.
 */
export function estimateCaretBottom({
  text,
  caret,
  contentHeight,
  width,
  fontSize,
  lineHeight,
  padding,
}: CaretEstimateInput): number | null {
  if (contentHeight <= 0) return null;
  const position = Math.max(0, Math.min(caret, text.length));
  if (position >= text.length) return contentHeight - padding;

  const charsPerLine = Math.max(
    1,
    Math.floor((width - padding * 2) / (fontSize * AVERAGE_GLYPH_WIDTH_RATIO)),
  );
  const lines = text.split('\n');

  let totalVisual = 0;
  let visualThroughCaret = 0;
  let offset = 0;
  let caretResolved = false;
  for (const line of lines) {
    const lineEnd = offset + line.length;
    if (!caretResolved && position <= lineEnd) {
      visualThroughCaret = totalVisual + visualLineCount(position - offset, charsPerLine);
      caretResolved = true;
    }
    totalVisual += visualLineCount(line.length, charsPerLine);
    offset = lineEnd + 1;
  }

  const textArea = Math.max(contentHeight - padding * 2, lineHeight);
  const scale = textArea / (totalVisual * lineHeight);
  const bottom = padding + visualThroughCaret * lineHeight * scale;
  return Math.min(bottom, contentHeight - padding);
}
