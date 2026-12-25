/**
 * Size stored with a drawing: the size it was created with, in whole units,
 * grown when something was drawn past its edge. Thumbnails and exports cut off
 * whatever lies outside it.
 */
export function getSceneSize(
  page: { width: number; height: number },
  bounds: { maxX: number; maxY: number } | null,
): { width: number; height: number } {
  return {
    width: Math.ceil(Math.max(page.width, bounds?.maxX ?? 0)),
    height: Math.ceil(Math.max(page.height, bounds?.maxY ?? 0)),
  };
}
