import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { GlassSurface } from './GlassSurface';

/** The glass reaches this far past the screen edges, so only the edge that faces the page bends it. */
export const GLASS_BLEED = 24;

const BOTTOM_SHADOW_OFFSET = -8;

export interface GlassEdgeBarProps {
  /** Which screen edge the bar is attached to. */
  edge: 'top' | 'bottom';
  /** Safe-area inset on that edge, in dp; the bar's own content starts past it. */
  inset: number;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

/**
 * A full-width bar of glass fixed to the top or bottom of the screen (headers, footers).
 * Place it in an absolutely positioned wrapper; its margins pull it past the edges that
 * are not the page's so the rim bends the page only along the edge that faces it.
 */
export function GlassEdgeBar({ edge, inset, style, children }: GlassEdgeBarProps) {
  const top = edge === 'top';
  return (
    <GlassSurface
      variant="bar"
      radius={0}
      pointerEvents="box-none"
      optics={top ? undefined : { shadowOffset: BOTTOM_SHADOW_OFFSET }}
      style={[
        {
          marginHorizontal: -GLASS_BLEED,
          paddingHorizontal: GLASS_BLEED,
          ...(top
            ? { marginTop: -GLASS_BLEED, paddingTop: inset + GLASS_BLEED }
            : { marginBottom: -GLASS_BLEED, paddingBottom: inset + GLASS_BLEED }),
        },
        style,
      ]}
    >
      {children}
    </GlassSurface>
  );
}
