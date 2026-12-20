import { isDarkColor, Palette, ThemeStyle } from './tokens';

export type ElevationTier = 'subtle' | 'raised' | 'floating';
export type Platform = 'ios' | 'android' | 'web';

interface TierSpec {
  offset: number;
  blur: number;
}

const TIERS: Record<ElevationTier, TierSpec> = {
  subtle: { offset: 2, blur: 4 },
  raised: { offset: 4, blur: 8 },
  floating: { offset: 8, blur: 16 },
};

export interface AndroidOverlays {
  offset: number;
  blur: number;
  highlight: string;
  shadow: string;
  inset: boolean;
}

export interface ElevationStyles {
  outer: Record<string, unknown>;
  inner: Record<string, unknown>;
  androidOverlays?: AndroidOverlays;
}

export interface BuildElevationArgs {
  tier: ElevationTier;
  inset: boolean;
  style: ThemeStyle;
  colors: Palette;
  platform: Platform;
}

/** Hairline that separates a translucent bar from the content scrolling under it. */
export function glassEdgeColor(isDark: boolean): string {
  return isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)';
}

export function buildElevation(args: BuildElevationArgs): ElevationStyles {
  const { tier, inset, style, colors, platform } = args;

  if (style === 'flat') {
    return { outer: {}, inner: {} };
  }

  if (style === 'neo-brutalist') {
    const borderColor = colors.border;
    const offset = tier === 'subtle' ? 2 : tier === 'raised' ? 3 : 4;
    if (platform === 'android') {
      return {
        outer: {
          borderWidth: 2,
          borderColor,
          elevation: 0,
        },
        inner: {},
        androidOverlays: undefined,
      };
    }
    return {
      outer: {
        shadowColor: borderColor,
        shadowOffset: { width: offset, height: offset },
        shadowOpacity: 1,
        shadowRadius: 0,
        borderWidth: 2,
        borderColor,
      },
      inner: {},
      androidOverlays: undefined,
    };
  }

  if (style === 'retrofuturistic') {
    // Retrofuturistic: colored neon glow border — no dual-shadow, no blur fallthrough.
    // Use accent as the glow color (electric cyan/amber in dark, muted teal in light).
    // Glow spread scales with tier: subtle=4px, raised=8px, floating=14px.
    const glowSize = tier === 'subtle' ? 4 : tier === 'raised' ? 8 : 14;
    const borderColor = colors.border;
    if (platform === 'android') {
      return {
        outer: {
          borderWidth: 1.5,
          borderColor: colors.accent,
          elevation: 0,
        },
        inner: {},
        androidOverlays: undefined,
      };
    }
    return {
      outer: {
        shadowColor: colors.accent,
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.9,
        shadowRadius: glowSize,
        borderWidth: 1.5,
        borderColor,
      },
      inner: {},
      androidOverlays: undefined,
    };
  }

  const { offset, blur } = TIERS[tier];
  const darkColor = colors.shadow;
  const lightColor = colors.highlight;

  if (platform === 'ios') {
    const topLeftColor = inset ? darkColor : lightColor;
    const bottomRightColor = inset ? lightColor : darkColor;
    return {
      outer: {
        shadowColor: bottomRightColor,
        shadowOffset: { width: offset, height: offset },
        shadowOpacity: 1,
        shadowRadius: blur,
      },
      inner: {
        shadowColor: topLeftColor,
        shadowOffset: { width: -offset, height: -offset },
        shadowOpacity: 1,
        shadowRadius: blur,
      },
    };
  }

  if (platform === 'web') {
    const offsetX = offset;
    const offsetY = offset;
    const blurRadius = blur;
    const color = inset ? lightColor : darkColor;
    return {
      outer: {
        shadowColor: color,
        shadowOffset: { width: offsetX, height: offsetY },
        shadowOpacity: 0.3,
        shadowRadius: blurRadius,
      },
      inner: {},
    };
  }

  // iOS-style shadows don't render on Android, so depth is carried by Material elevation
  // plus an edge. The edge has to read against the surface: a shadow-coloured border
  // disappears on the near-black dark palettes, so dark surfaces get a light rim.
  const elevationVal = tier === 'subtle' ? 2 : tier === 'raised' ? 4 : 8;
  const borderWidth = tier === 'subtle' ? 0.5 : tier === 'raised' ? 1 : 1.5;
  const darkSurface = isDarkColor(colors.surface);
  const rim = tier === 'subtle' ? 0.1 : tier === 'raised' ? 0.13 : 0.17;
  const borderColor = darkSurface
    ? inset
      ? 'rgba(0,0,0,0.6)'
      : `rgba(255,255,255,${rim})`
    : inset
      ? darkColor
      : `${darkColor}80`;
  return {
    outer: {
      elevation: elevationVal,
      borderColor,
      borderWidth,
    },
    inner: {},
    androidOverlays: undefined,
  };
}
