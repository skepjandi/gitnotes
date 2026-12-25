import { describe, expect, it } from '@jest/globals';
import { draggedPosition, fitGraph, getGraphContentTopInset, getGraphViewportStyle } from '../../src/screens/graphViewLayout';

describe('GraphViewScreen layout', () => {
  it('reserves the screen header before graph content starts', () => {
    expect(getGraphContentTopInset(84)).toBe(84);
    expect(getGraphContentTopInset(-1)).toBe(0);
  });

  it('clips the transformed graph viewport so it cannot intercept controls above it', () => {
    expect(getGraphViewportStyle()).toEqual({ overflow: 'hidden' });
  });

  it('shows every node in a small view, centered', () => {
    const nodes = [{ x: 500, y: 700 }, { x: 1500, y: 1100 }, { x: 900, y: 1300 }];
    const { scale, focusX, focusY } = fitGraph(nodes, 400, 600);
    const onScreen = nodes.map((node) => ({ x: 200 + scale * (node.x - focusX), y: 300 + scale * (node.y - focusY) }));

    for (const node of onScreen) {
      expect(node.x).toBeGreaterThan(0);
      expect(node.x).toBeLessThan(400);
      expect(node.y).toBeGreaterThan(0);
      expect(node.y).toBeLessThan(600);
    }
    expect(onScreen[0].x + onScreen[1].x).toBeCloseTo(400);
    expect(onScreen[0].y + onScreen[2].y).toBeCloseTo(600);
  });

  it('keeps a single node in the middle at a readable size', () => {
    expect(fitGraph([{ x: 1000, y: 1000 }], 400, 600)).toEqual({ scale: 2.5, focusX: 1000, focusY: 1000 });
  });

  it('keeps a dragged node under the finger, whatever the zoom', () => {
    const origin = { x: 1000, y: 1000 };
    expect(draggedPosition(origin, 10, -20, 0.5, 2000, 2000)).toEqual({ x: 1020, y: 960 });
    expect(draggedPosition(origin, 5000, -5000, 1, 2000, 2000)).toEqual({ x: 1924, y: 76 });
  });
});
