import { estimateCaretBottom } from '../../src/utils/caretPosition';

const base = { width: 376, fontSize: 16, lineHeight: 24, padding: 16 };

describe('estimateCaretBottom', () => {
  it('returns null until the content has been measured', () => {
    expect(estimateCaretBottom({ ...base, text: 'abc', caret: 3, contentHeight: 0 })).toBeNull();
  });

  it('is exact when the caret is at the end of the text', () => {
    expect(estimateCaretBottom({ ...base, text: 'a\nb\nc', caret: 5, contentHeight: 112 })).toBe(96);
  });

  it('places a mid-text caret on the matching line of a measured block', () => {
    const text = 'one\ntwo\nthree\nfour';
    const contentHeight = 4 * 24 + 32;
    expect(estimateCaretBottom({ ...base, text, caret: 1, contentHeight })).toBe(16 + 24);
    expect(estimateCaretBottom({ ...base, text, caret: 9, contentHeight })).toBe(16 + 72);
  });

  it('weights long wrapped lines more than short ones', () => {
    const long = 'x'.repeat(120);
    const text = `${long}\nshort\nend`;
    const contentHeight = 7 * 24 + 32;
    const afterLong = estimateCaretBottom({ ...base, text, caret: long.length + 3, contentHeight })!;
    const afterShort = estimateCaretBottom({ ...base, text: `a\nb\nc\nend`, caret: 2, contentHeight: 4 * 24 + 32 })!;
    expect(afterLong).toBeGreaterThan(16 + 2 * 24);
    expect(afterShort).toBe(16 + 2 * 24);
  });

  it('never exceeds the bottom of the text area', () => {
    const bottom = estimateCaretBottom({ ...base, text: 'abc\ndef', caret: 2, contentHeight: 40 });
    expect(bottom).toBeLessThanOrEqual(40 - 16);
  });
});
