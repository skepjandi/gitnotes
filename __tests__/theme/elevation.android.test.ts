import { buildElevation } from '../../src/theme/elevation';
import { FLAT_DARK, NEUMORPHIC_DARK, NEUMORPHIC_LIGHT } from '../../src/theme/tokens';

function androidOuter(colors: typeof NEUMORPHIC_DARK, inset = false, tier: 'subtle' | 'raised' | 'floating' = 'raised') {
  return buildElevation({ tier, inset, style: 'neumorphic', colors, platform: 'android' }).outer as Record<string, unknown>;
}

describe('buildElevation on Android (neumorphic)', () => {
  it('draws a light rim on the near-black dark palette, where a shadow-coloured border vanishes', () => {
    const outer = androidOuter(NEUMORPHIC_DARK);
    expect(outer.borderColor).toMatch(/^rgba\(255,255,255,0\.\d+\)$/);
    expect(outer.borderWidth).toBe(1);
  });

  it('strengthens the rim with the tier so floating surfaces read above raised ones', () => {
    const alpha = (tier: 'subtle' | 'raised' | 'floating') =>
      Number(String(androidOuter(NEUMORPHIC_DARK, false, tier).borderColor).match(/,([\d.]+)\)$/)?.[1]);
    expect(alpha('subtle')).toBeLessThan(alpha('raised'));
    expect(alpha('raised')).toBeLessThan(alpha('floating'));
  });

  it('sinks a pressed dark surface with a dark edge instead of a rim', () => {
    expect(androidOuter(NEUMORPHIC_DARK, true).borderColor).toBe('rgba(0,0,0,0.6)');
  });

  it('keeps a shadow-tinted edge on light surfaces', () => {
    expect(androidOuter(NEUMORPHIC_LIGHT).borderColor).toBe(`${NEUMORPHIC_LIGHT.shadow}80`);
  });

  it('adds no elevation styles for the flat theme', () => {
    const result = buildElevation({ tier: 'raised', inset: false, style: 'flat', colors: FLAT_DARK, platform: 'android' });
    expect(result.outer).toEqual({});
  });
});
