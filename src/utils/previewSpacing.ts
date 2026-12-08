export type PreviewSpacing = 'compact' | 'github' | 'relaxed';

export const PREVIEW_SPACINGS: readonly PreviewSpacing[] = ['compact', 'github', 'relaxed'];
export const DEFAULT_PREVIEW_SPACING: PreviewSpacing = 'github';

export function isPreviewSpacing(value: unknown): value is PreviewSpacing {
  return typeof value === 'string' && (PREVIEW_SPACINGS as readonly string[]).includes(value);
}

export interface SpacingMetrics {
  /** Body text line height in px. */
  lineHeight: number;
  /** Gap below a block (paragraph, list, quote, code) in px. */
  block: number;
  /** Gap between consecutive list items in px. */
  item: number;
}

// `github` mirrors github.com's markdown body: 16px text on a 1.5 line height
// with 16px between blocks and 4px between list items.
export const SPACING_METRICS: Record<PreviewSpacing, SpacingMetrics> = {
  compact: { lineHeight: 22, block: 8, item: 2 },
  github: { lineHeight: 24, block: 16, item: 4 },
  relaxed: { lineHeight: 26, block: 24, item: 8 },
};
