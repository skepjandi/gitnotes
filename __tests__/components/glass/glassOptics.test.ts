import {
  buildGlassUniforms,
  hexToRgb,
  resolveGlassOptics,
  type GlassUniformInput,
} from '@/components/glass/glassOptics';
import {
  frostSigmaPx,
  glassOriginInSnapshot,
  overlapsSnapshot,
  resolveRadius,
  snapshotScale,
  SOFT_SCALE,
} from '@/components/glass/backdropGeometry';
import { isGlassTheme } from '@/components/glass/useGlassEnabled';

const baseInput = (overrides: Partial<GlassUniformInput> = {}): GlassUniformInput => ({
  width: 100,
  height: 40,
  radius: 20,
  origin: [30, 60],
  scale: 3,
  softScale: SOFT_SCALE,
  hasBackdrop: true,
  optics: resolveGlassOptics('bar', false),
  isDark: false,
  surface: [1, 1, 1],
  refraction: 1,
  press: 0,
  pressAt: [50, 20],
  ...overrides,
});

describe('hexToRgb', () => {
  it('reads six and three digit hex', () => {
    expect(hexToRgb('#ff8000')).toEqual([1, 128 / 255, 0]);
    expect(hexToRgb('#0f0')).toEqual([0, 1, 0]);
  });

  it('falls back instead of throwing on a colour it cannot read', () => {
    expect(hexToRgb('rgba(0,0,0,0.5)', [0.1, 0.2, 0.3])).toEqual([0.1, 0.2, 0.3]);
  });
});

describe('resolveGlassOptics', () => {
  it('lets the dark variant of a look differ from the light one', () => {
    const light = resolveGlassOptics('pane', false);
    const dark = resolveGlassOptics('pane', true);
    expect(dark.tintAlpha).not.toBe(light.tintAlpha);
    expect(dark.bezel).toBe(light.bezel);
  });

  it('keeps a pane frostier than a lens so that text on it stays readable', () => {
    expect(resolveGlassOptics('pane', false).frost).toBeGreaterThan(resolveGlassOptics('lens', false).frost);
    expect(resolveGlassOptics('pane', false).tintAlpha).toBeGreaterThan(resolveGlassOptics('lens', false).tintAlpha);
  });

  it('applies overrides over the look', () => {
    expect(resolveGlassOptics('bar', true, { frost: 0.1 }).frost).toBe(0.1);
  });
});

describe('buildGlassUniforms', () => {
  it('passes the geometry and the backdrop flag to the shader', () => {
    const uniforms = buildGlassUniforms(baseInput());
    expect(uniforms.uSize).toEqual([100, 40]);
    expect(uniforms.uOrigin).toEqual([30, 60]);
    expect(uniforms.uScale).toBe(3);
    expect(uniforms.uHasBackdrop).toBe(1);
    expect(buildGlassUniforms(baseInput({ hasBackdrop: false })).uHasBackdrop).toBe(0);
  });

  it('tints dark glass with a dark grey unless a tint is given', () => {
    expect(buildGlassUniforms(baseInput({ isDark: true })).uTint).not.toEqual([1, 1, 1]);
    expect(buildGlassUniforms(baseInput({ isDark: true, tint: [1, 0, 0] })).uTint).toEqual([1, 0, 0]);
    expect(buildGlassUniforms(baseInput()).uDark).toBe(0);
    expect(buildGlassUniforms(baseInput({ isDark: true })).uDark).toBe(1);
  });
});

describe('backdrop geometry', () => {
  it('derives the snapshot scale from native pixels per laid-out dp', () => {
    expect(snapshotScale(1170, 390)).toBe(3);
    expect(snapshotScale(0, 390)).toBe(1);
    expect(snapshotScale(1170, 0)).toBe(1);
  });

  it('places a glass in the snapshot relative to the captured view, in snapshot pixels', () => {
    expect(glassOriginInSnapshot({ x: 24, y: 700 }, { x: 0, y: 0 }, 3)).toEqual([72, 2100]);
    expect(glassOriginInSnapshot({ x: 24, y: 700 }, { x: 0, y: 20 }, 2)).toEqual([48, 1360]);
  });

  it('works out the frost sigma in the blurred copy from dp and scale', () => {
    expect(frostSigmaPx(3)).toBeCloseTo(9 * 3 * SOFT_SCALE);
    expect(frostSigmaPx(0.01)).toBe(1);
  });

  it('resolves a pill to half the shorter side and clamps a number to it', () => {
    expect(resolveRadius('pill', 200, 60)).toBe(30);
    expect(resolveRadius(100, 200, 60)).toBe(30);
    expect(resolveRadius(12, 200, 60)).toBe(12);
    expect(resolveRadius(0, 200, 60)).toBe(0);
  });

  it('does not bend a surface that lies wholly outside the snapshot', () => {
    const image = { width: 1000, height: 2000 };
    expect(overlapsSnapshot([100, 100], { width: 50, height: 20 }, 3, image)).toBe(true);
    expect(overlapsSnapshot([-500, 100], { width: 50, height: 20 }, 3, image)).toBe(false);
    expect(overlapsSnapshot([100, 2400], { width: 50, height: 20 }, 3, image)).toBe(false);
  });
});

describe('isGlassTheme', () => {
  it('keeps the hard-identity themes on their own surfaces', () => {
    expect(isGlassTheme('neo-brutalist')).toBe(false);
    expect(isGlassTheme('retrofuturistic')).toBe(false);
    expect(isGlassTheme('terminal-mono')).toBe(false);
    expect(isGlassTheme('crt-green')).toBe(false);
  });

  it('draws glass in the soft themes', () => {
    expect(isGlassTheme('flat')).toBe(true);
    expect(isGlassTheme('neumorphic')).toBe(true);
    expect(isGlassTheme('developer-desk')).toBe(true);
  });
});
