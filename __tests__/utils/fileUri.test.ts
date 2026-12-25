import { joinFileUri } from '@/utils/fileUri';

const root = 'file:///docs/GitNotes';

describe('joinFileUri', () => {
  it.each(['notes/C# notes.md', 'notes/100% done?.md', 'notes/a:b.md', 'notes/日記.md', 'notes/%20.md', 'plain.md'])(
    'round-trips %s through URI parsing',
    (path) => {
      const { pathname, hash, search } = new URL(joinFileUri(root, path));

      expect(decodeURIComponent(pathname)).toBe(`/docs/GitNotes/${path}`);
      expect(hash + search).toBe('');
    },
  );

  it('accepts a root with a trailing slash and a path with a leading one', () => {
    expect(joinFileUri(`${root}/`, '/a/b.md')).toBe(`${root}/a/b.md`);
  });
});
