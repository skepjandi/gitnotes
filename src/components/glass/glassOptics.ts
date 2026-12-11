export type GlassVariant = 'bar' | 'pane' | 'chip' | 'lens';

export type Rgb = readonly [number, number, number];

/** Optics in dp, tuned against the liquid-glass kit's card, button and lens looks. */
export interface GlassOptics {
  /** Width of the bevel the backdrop is bent across. */
  bezel: number;
  /** How far the very rim pulls the backdrop in. */
  pull: number;
  zoom: number;
  /** Colour split along the bend (0 = none). */
  dispersion: number;
  /** How much of the blurred copy replaces the sharp bend in the middle (0–1). */
  frost: number;
  /** Fraction of that frost that survives at the rim, so the bend stays readable. */
  frostEdge: number;
  saturation: number;
  tintAlpha: number;
  rim: number;
  rimWidth: number;
  inner: number;
  fresnel: number;
  sheen: number;
  shadowOpacity: number;
  shadowBlur: number;
  shadowOffset: number;
}

const LIGHT_TINT: Rgb = [1, 1, 1];
const DARK_TINT: Rgb = [0.157, 0.165, 0.18];

interface VariantOptics {
  light: GlassOptics;
  dark: GlassOptics;
}

function pair(light: GlassOptics, dark: Partial<GlassOptics>): VariantOptics {
  return { light, dark: { ...light, ...dark } };
}

const BAR: GlassOptics = {
  bezel: 15,
  pull: 13,
  zoom: 1,
  dispersion: 0.12,
  frost: 0.78,
  frostEdge: 0.3,
  saturation: 1.45,
  tintAlpha: 0.34,
  rim: 0.95,
  rimWidth: 1.1,
  inner: 0.9,
  fresnel: 0.8,
  sheen: 0.8,
  shadowOpacity: 0.16,
  shadowBlur: 16,
  shadowOffset: 8,
};

const PANE: GlassOptics = {
  bezel: 22,
  pull: 15,
  zoom: 1,
  dispersion: 0.08,
  frost: 0.94,
  frostEdge: 0.5,
  saturation: 1.5,
  tintAlpha: 0.68,
  rim: 0.85,
  rimWidth: 1.1,
  inner: 0.7,
  fresnel: 0.6,
  sheen: 0.7,
  shadowOpacity: 0.2,
  shadowBlur: 28,
  shadowOffset: 14,
};

const CHIP: GlassOptics = {
  bezel: 10,
  pull: 9,
  zoom: 1,
  dispersion: 0.12,
  frost: 0.55,
  frostEdge: 0.2,
  saturation: 1.35,
  tintAlpha: 0.3,
  rim: 1,
  rimWidth: 1,
  inner: 1,
  fresnel: 0.9,
  sheen: 0.9,
  shadowOpacity: 0.14,
  shadowBlur: 10,
  shadowOffset: 4,
};

const LENS: GlassOptics = {
  bezel: 13,
  pull: 11,
  zoom: 1,
  dispersion: 0.16,
  frost: 0.15,
  frostEdge: 0,
  saturation: 1.25,
  tintAlpha: 0.14,
  rim: 1,
  rimWidth: 1,
  inner: 0.6,
  fresnel: 1,
  sheen: 0.7,
  shadowOpacity: 0.12,
  shadowBlur: 10,
  shadowOffset: 3,
};

export const GLASS_VARIANTS: Record<GlassVariant, VariantOptics> = {
  bar: pair(BAR, { tintAlpha: 0.3, rim: 0.75, sheen: 0.5, shadowOpacity: 0.34 }),
  pane: pair(PANE, { tintAlpha: 0.6, rim: 0.7, sheen: 0.5, shadowOpacity: 0.42 }),
  chip: pair(CHIP, { tintAlpha: 0.26, rim: 0.8, sheen: 0.6, shadowOpacity: 0.3 }),
  lens: pair(LENS, { tintAlpha: 0.12, rim: 0.85, shadowOpacity: 0.25 }),
};

export function resolveGlassOptics(
  variant: GlassVariant,
  isDark: boolean,
  overrides?: Partial<GlassOptics>,
): GlassOptics {
  const base = GLASS_VARIANTS[variant][isDark ? 'dark' : 'light'];
  return overrides ? { ...base, ...overrides } : base;
}

export function hexToRgb(hex: string, fallback: Rgb = [1, 1, 1]): Rgb {
  const match = /^#([0-9a-f]{6}|[0-9a-f]{3})/i.exec(hex.trim());
  if (!match) return fallback;
  const digits = match[1].length === 3 ? match[1].replace(/./g, '$&$&') : match[1];
  const n = parseInt(digits, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Light comes from the top left, as in the kit's studio lighting. */
export const GLASS_LIGHT_DIRECTION: readonly [number, number] = [-0.62, -0.78];

export interface GlassUniformInput {
  width: number;
  height: number;
  radius: number;
  /** Where the glass's top-left corner lies in the snapshot, in snapshot px. */
  origin: readonly [number, number];
  /** Snapshot px per dp. */
  scale: number;
  /** Blurred-copy px per snapshot px. */
  softScale: number;
  hasBackdrop: boolean;
  optics: GlassOptics;
  isDark: boolean;
  surface: Rgb;
  /** 0–1: how much of the rim bend is applied (calmed while the page is moving). */
  refraction: number;
  press: number;
  pressAt: readonly [number, number];
  tint?: Rgb;
}

export type GlassUniforms = Record<string, number | number[]>;

export function buildGlassUniforms(input: GlassUniformInput): GlassUniforms {
  const { optics, isDark } = input;
  return {
    uSize: [input.width, input.height],
    uOrigin: [input.origin[0], input.origin[1]],
    uScale: input.scale,
    uSoftScale: input.softScale,
    uHasBackdrop: input.hasBackdrop ? 1 : 0,
    uRadius: input.radius,
    uBezel: optics.bezel,
    uPull: optics.pull,
    uZoom: optics.zoom,
    uDisp: optics.dispersion,
    uRefract: input.refraction,
    uFrost: optics.frost,
    uFrostEdge: optics.frostEdge,
    uSat: optics.saturation,
    uTint: [...(input.tint ?? (isDark ? DARK_TINT : LIGHT_TINT))],
    uTintAlpha: optics.tintAlpha,
    uSurface: [...input.surface],
    uRim: optics.rim,
    uRimWidth: optics.rimWidth,
    uInner: optics.inner,
    uFresnel: optics.fresnel,
    uSheen: optics.sheen,
    uLight: [GLASS_LIGHT_DIRECTION[0], GLASS_LIGHT_DIRECTION[1]],
    uDark: isDark ? 1 : 0,
    uPress: input.press,
    uPressAt: [input.pressAt[0], input.pressAt[1]],
  };
}
