export interface WindowRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** The blurred copy of the backdrop is drawn at this fraction of the snapshot's size. */
export const SOFT_SCALE = 0.25;

/** Gaussian sigma of the frost, in dp, before it is carried to the blurred copy's pixels. */
export const FROST_SIGMA_DP = 9;

/** Snapshot pixels per dp: the screenshot is native-resolution, the source view is laid out in dp. */
export function snapshotScale(imageWidth: number, sourceWidth: number): number {
  if (sourceWidth <= 0 || imageWidth <= 0) return 1;
  return imageWidth / sourceWidth;
}

/** Where a glass's top-left corner lies in the snapshot, in snapshot pixels. */
export function glassOriginInSnapshot(
  glass: Pick<WindowRect, 'x' | 'y'>,
  source: Pick<WindowRect, 'x' | 'y'>,
  scale: number,
): [number, number] {
  return [(glass.x - source.x) * scale, (glass.y - source.y) * scale];
}

export function frostSigmaPx(scale: number): number {
  return Math.max(FROST_SIGMA_DP * scale * SOFT_SCALE, 1);
}

/** Corner radius of a surface: `pill` is half the shorter side, a number is clamped to it. */
export function resolveRadius(radius: number | 'pill', width: number, height: number): number {
  const max = Math.min(width, height) / 2;
  if (radius === 'pill') return max;
  return Math.max(0, Math.min(radius, max));
}

/**
 * A surface far outside the snapshot (a window the snapshot never saw, such as a sheet drawn in
 * another native window at an unmeasured place) would read clamped edge pixels: not worth bending.
 */
export function overlapsSnapshot(
  origin: readonly [number, number],
  size: { width: number; height: number },
  scale: number,
  image: { width: number; height: number },
): boolean {
  const right = origin[0] + size.width * scale;
  const bottom = origin[1] + size.height * scale;
  return right > 0 && bottom > 0 && origin[0] < image.width && origin[1] < image.height;
}
