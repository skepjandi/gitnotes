/**
 * Compiles the liquid-glass lens in real Skia (CanvasKit, the web build of the same engine the app
 * ships) and renders it, so a shader that Skia rejects, a uniform the optics forget to set, or a lens
 * that no longer bends its rim fails here instead of on a phone.
 */
import path from 'path';
import { GLASS_SKSL } from '@/components/glass/glassShader';
import { buildGlassUniforms, resolveGlassOptics, type GlassOptics } from '@/components/glass/glassOptics';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type CanvasKit = any;

const WIDTH = 200;
const HEIGHT = 80;
const STRIPE = 6;

const BARE: Partial<GlassOptics> = {
  frost: 0,
  frostEdge: 0,
  dispersion: 0,
  saturation: 1,
  tintAlpha: 0,
  rim: 0,
  fresnel: 0,
  inner: 0,
  sheen: 0,
};

let ck: CanvasKit;

beforeAll(async () => {
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  const dir = path.dirname(require.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'));
  ck = await init({ locateFile: (file: string) => path.join(dir, file) });
});

function stripedBackdrop() {
  const surface = ck.MakeSurface(WIDTH, HEIGHT);
  const canvas = surface.getCanvas();
  const paint = new ck.Paint();
  for (let x = 0; x < WIDTH; x += STRIPE) {
    const dark = (x / STRIPE) % 2 === 0;
    paint.setColor(dark ? ck.Color(0, 0, 0, 1) : ck.Color(255, 255, 255, 1));
    canvas.drawRect(ck.XYWHRect(x, 0, STRIPE, HEIGHT), paint);
  }
  return surface.makeImageSnapshot();
}

function flatten(effect: CanvasKit, uniforms: Record<string, number | number[]>): Float32Array {
  const flat = new Float32Array(effect.getUniformFloatCount());
  for (let i = 0; i < effect.getUniformCount(); i++) {
    const name: string = effect.getUniformName(i);
    const info = effect.getUniform(i);
    const value = uniforms[name];
    if (value === undefined) throw new Error(`uniform ${name} is declared by the shader but never set`);
    const parts = Array.isArray(value) ? value : [value];
    for (let k = 0; k < info.columns * info.rows; k++) flat[info.slot + k] = parts[k];
  }
  return flat;
}

function render(options: { refraction: number; hasBackdrop: boolean; overrides?: Partial<GlassOptics> }) {
  const effect = ck.RuntimeEffect.Make(GLASS_SKSL);
  const backdrop = stripedBackdrop();
  const sampling = [ck.TileMode.Clamp, ck.TileMode.Clamp, ck.FilterMode.Nearest, ck.MipmapMode.None] as const;
  const sharp = backdrop.makeShaderOptions(...sampling);
  const optics = { ...resolveGlassOptics('bar', false), ...BARE, ...options.overrides };
  const uniforms = buildGlassUniforms({
    width: WIDTH,
    height: HEIGHT,
    radius: HEIGHT / 2,
    origin: [0, 0],
    scale: 1,
    softScale: 1,
    hasBackdrop: options.hasBackdrop,
    optics,
    isDark: false,
    surface: [1, 1, 1],
    refraction: options.refraction,
    press: 0,
    pressAt: [WIDTH / 2, HEIGHT / 2],
  });
  const shader = effect.makeShaderWithChildren(flatten(effect, uniforms), [sharp, sharp]);
  const surface = ck.MakeSurface(WIDTH, HEIGHT);
  const paint = new ck.Paint();
  paint.setShader(shader);
  surface.getCanvas().drawRect(ck.XYWHRect(0, 0, WIDTH, HEIGHT), paint);
  const pixels: Uint8Array = surface
    .makeImageSnapshot()
    .readPixels(0, 0, {
      width: WIDTH,
      height: HEIGHT,
      colorType: ck.ColorType.RGBA_8888,
      alphaType: ck.AlphaType.Premul,
      colorSpace: ck.ColorSpace.SRGB,
    });
  return {
    effect,
    at: (x: number, y: number) => {
      const i = (y * WIDTH + x) * 4;
      return [pixels[i], pixels[i + 1], pixels[i + 2], pixels[i + 3]];
    },
  };
}

describe('liquid-glass lens shader', () => {
  it('compiles and is given every uniform it declares', () => {
    const { effect } = render({ refraction: 1, hasBackdrop: true });
    expect(effect).not.toBeNull();
    const declared = Array.from({ length: effect.getUniformCount() }, (_, i) => effect.getUniformName(i)).sort();
    const given = Object.keys(
      buildGlassUniforms({
        width: 1,
        height: 1,
        radius: 0,
        origin: [0, 0],
        scale: 1,
        softScale: 1,
        hasBackdrop: false,
        optics: resolveGlassOptics('bar', false),
        isDark: false,
        surface: [1, 1, 1],
        refraction: 1,
        press: 0,
        pressAt: [0, 0],
      }),
    ).sort();
    expect(given).toEqual(declared);
  });

  it('bends the backdrop at the rim and leaves the middle of the glass alone', () => {
    const flat = render({ refraction: 0, hasBackdrop: true });
    const bent = render({ refraction: 1, hasBackdrop: true });

    expect(bent.at(100, 40)).toEqual(flat.at(100, 40));
    expect(flat.at(3, 40)).not.toEqual(bent.at(3, 40));
  });

  it('shows the picture as it is when the bend is calmed to nothing', () => {
    const flat = render({ refraction: 0, hasBackdrop: true });
    expect(flat.at(3, 40)).toEqual([0, 0, 0, 255]);
    expect(flat.at(STRIPE + 3, 40)).toEqual([255, 255, 255, 255]);
  });

  it('draws a translucent tint, not an opaque body, where there is no backdrop yet', () => {
    const { at } = render({ refraction: 1, hasBackdrop: false, overrides: { tintAlpha: 0.5 } });
    const [, , , alpha] = at(100, 40);
    expect(alpha).toBeGreaterThan(120);
    expect(alpha).toBeLessThan(136);
  });

  it('splits the colour channels along the bend when dispersion is on', () => {
    const plain = render({ refraction: 1, hasBackdrop: true });
    const split = render({ refraction: 1, hasBackdrop: true, overrides: { dispersion: 0.6 } });
    const [r, g, b] = split.at(3, 40);
    expect(new Set([r, g, b]).size).toBeGreaterThan(1);
    const [pr, pg, pb] = plain.at(3, 40);
    expect(pr).toBe(pg);
    expect(pg).toBe(pb);
  });
});
