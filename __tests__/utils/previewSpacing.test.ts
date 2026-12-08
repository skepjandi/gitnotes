import { getMarkdownStyles } from '../../src/utils/preview';
import { isPreviewSpacing } from '../../src/utils/previewSpacing';

const colors = {
  text: '#111',
  textSecondary: '#666',
  primary: '#06f',
  border: '#ddd',
  surface: '#fff',
  background: '#fff',
};

describe('getMarkdownStyles spacing presets', () => {
  it('defaults to GitHub rhythm: 24px line height, 16px between blocks, no library padding', () => {
    const styles = getMarkdownStyles(colors, false);
    expect(styles.text?.lineHeight).toBe(24);
    expect(styles.paragraph).toEqual({ paddingVertical: 0, marginTop: 0, marginBottom: 16 });
    expect(styles.list?.marginBottom).toBe(16);
    expect(styles.li?.marginBottom).toBe(4);
  });

  it('compact is tighter and relaxed is looser than github between paragraphs', () => {
    const gap = (spacing: 'compact' | 'github' | 'relaxed') =>
      getMarkdownStyles(colors, false, undefined, spacing).paragraph?.marginBottom as number;
    expect(gap('compact')).toBeLessThan(gap('github'));
    expect(gap('github')).toBeLessThan(gap('relaxed'));
  });

  it('validates persisted values', () => {
    expect(isPreviewSpacing('compact')).toBe(true);
    expect(isPreviewSpacing('huge')).toBe(false);
    expect(isPreviewSpacing(null)).toBe(false);
  });
});
