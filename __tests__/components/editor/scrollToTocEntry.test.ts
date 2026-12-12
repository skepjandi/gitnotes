import { APPROX_LINE_PX, scrollToTocEntry } from '../../../src/components/editor/editorShared';

describe('scrollToTocEntry', () => {
  const entry = { level: 2, text: 'Getting Started!', lineIndex: 10 };

  it('scrolls to the measured heading offset when known', () => {
    const scrollTo = jest.fn();
    scrollToTocEntry({ scrollTo }, new Map([['getting-started', 340]]), entry);
    expect(scrollTo).toHaveBeenCalledWith({ y: 340, animated: true });
  });

  it('falls back to an estimate from the source line', () => {
    const scrollTo = jest.fn();
    scrollToTocEntry({ scrollTo }, new Map(), entry);
    expect(scrollTo).toHaveBeenCalledWith({ y: 10 * APPROX_LINE_PX, animated: true });
  });

  it('ignores a missing scroll view', () => {
    expect(() => scrollToTocEntry(null, new Map(), entry)).not.toThrow();
  });
});
