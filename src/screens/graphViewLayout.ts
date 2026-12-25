export const MIN_SCALE = 0.25;
export const MAX_SCALE = 2.5;

/** Room around the outermost nodes, which are drawn around their position. */
const FIT_PADDING = 72;

export function getGraphContentTopInset(headerHeight: number): number {
  return Math.max(0, headerHeight);
}

export function getGraphViewportStyle(): { overflow: 'hidden' } {
  return { overflow: 'hidden' };
}

/** Scale and middle point that show all nodes in a view of the given size. */
export function fitGraph(
  nodes: { x: number; y: number }[],
  viewWidth: number,
  viewHeight: number,
): { scale: number; focusX: number; focusY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    minX = Math.min(minX, node.x);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x);
    maxY = Math.max(maxY, node.y);
  }
  const scale = Math.min(viewWidth / (maxX - minX + FIT_PADDING * 2), viewHeight / (maxY - minY + FIT_PADDING * 2));
  return {
    scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale)),
    focusX: (minX + maxX) / 2,
    focusY: (minY + maxY) / 2,
  };
}
