import { useTheme } from '../../contexts/ThemeContext';
import { useReduceTransparency } from '../../hooks/useReduceTransparency';
import { useGlassPreference } from '../../stores/glassStore';
import type { ThemeStyle } from '../../theme/tokens';

/** Themes with a hard identity of their own (borders, hard shadows, terminals) keep their own surfaces. */
const OPAQUE_THEMES: ReadonlySet<ThemeStyle> = new Set([
  'neo-brutalist',
  'retrofuturistic',
  'terminal-mono',
  'crt-green',
]);

export function isGlassTheme(style: ThemeStyle): boolean {
  return !OPAQUE_THEMES.has(style);
}

/**
 * Whether liquid glass may draw: the user wants it, the theme is one that suits it, and the OS
 * has not asked for less transparency. Components fall back to their plain surface otherwise.
 */
export function useGlassEnabled(): boolean {
  const preferred = useGlassPreference();
  const reduceTransparency = useReduceTransparency();
  const { style } = useTheme();
  return preferred && !reduceTransparency && isGlassTheme(style);
}
