import { getSceneSize } from '@/utils/canvasSize';

describe('getSceneSize', () => {
  it('keeps the size the canvas was created with', () => {
    expect(getSceneSize({ width: 1024, height: 1024 }, { maxX: 200, maxY: 300 })).toEqual({ width: 1024, height: 1024 });
    expect(getSceneSize({ width: 1024, height: 768 }, null)).toEqual({ width: 1024, height: 768 });
  });

  it('grows to include what was drawn past the edge', () => {
    expect(getSceneSize({ width: 400, height: 600 }, { maxX: 720.2, maxY: 100 })).toEqual({ width: 721, height: 600 });
  });

  it('stores whole numbers for a size taken from the screen', () => {
    expect(getSceneSize({ width: 411.42855, height: 648.7619 }, null)).toEqual({ width: 412, height: 649 });
  });
});
