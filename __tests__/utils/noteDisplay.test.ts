import { getNoteDisplayParts } from '../../src/utils/noteDisplay';

describe('getNoteDisplayParts', () => {
  it('uses the repo path for pulled notes whose title was flattened', () => {
    expect(
      getNoteDisplayParts({ title: 'Test Books rest', filePath: 'Test/Books/rest.md', folderPath: undefined }),
    ).toEqual({ name: 'rest', folder: 'Test/Books' });
  });

  it('keeps dashes and underscores from the real filename', () => {
    expect(getNoteDisplayParts({ title: 'my note', filePath: 'a/my-note_v2.norg' }).name).toBe('my-note_v2');
  });

  it.each([
    ['Buy Milk!', 'notes/buy-milk.md'],
    ['Buy Milk!', 'notes/buy-milk-1.md'],
    ['日記: 十二月', 'notes/日記-十二月.md'],
  ])('shows the title %s as typed for %s', (title, filePath) => {
    expect(getNoteDisplayParts({ title, filePath }).name).toBe(title);
  });

  it.each([
    ['Project Plan', 'Project-Plan.md', 'Project-Plan'],
    ['Buy', 'buy-milk.md', 'buy-milk'],
    // Could just as well be the flattened title of a pulled file, so its real name wins.
    ['日記 十二月', '日記-十二月.md', '日記-十二月'],
    ['buy milk', 'buy-milk.md', 'buy-milk'],
  ])('shows the file name when "%s" did not name %s', (title, filePath, name) => {
    expect(getNoteDisplayParts({ title, filePath }).name).toBe(name);
  });

  it('reports no folder for root-level files', () => {
    expect(getNoteDisplayParts({ title: 'readme', filePath: 'readme.md' })).toEqual({ name: 'readme', folder: null });
  });

  it('falls back to title and folderPath for notes without a file path', () => {
    expect(getNoteDisplayParts({ title: 'Draft', folderPath: '/Journal/2026/' })).toEqual({
      name: 'Draft',
      folder: 'Journal/2026',
    });
  });

  it('treats a bare slash folderPath as root', () => {
    expect(getNoteDisplayParts({ title: 'Draft', folderPath: '/' }).folder).toBeNull();
  });
});
