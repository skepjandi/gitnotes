import { moveRepoImages, showRepoImages } from '@/utils/noteImages';

const CLONE = 'file:///clones/me/notes';

describe('showRepoImages', () => {
  it.each([
    ['beside the note', 'images/a.png', `${CLONE}/work/images/a.png`],
    ['up a folder', '../pics/a.png', `${CLONE}/pics/a.png`],
    ['from the top', '/pics/a.png', `${CLONE}/pics/a.png`],
    ['with an encoded space', './my%20pic.png', `${CLONE}/work/my%20pic.png`],
    ['with parentheses', 'a%281%29.png', `${CLONE}/work/a%281%29.png`],
  ])('points a markdown image %s at the clone', (_name, path, uri) => {
    expect(showRepoImages(`text ![x](${path}) more`, 'markdown', 'work/note.md', CLONE)).toBe(`text ![x](${uri}) more`);
  });

  it('handles notes at the top, titles, org and neorg', () => {
    expect(showRepoImages('![x](a.png "Title")', 'markdown', 'README.md', CLONE)).toBe(`![x](${CLONE}/a.png "Title")`);
    expect(showRepoImages('[[file:images/a b.png]][cap]', 'org', 'n/x.org', CLONE)).toBe(
      `[[file:${CLONE}/n/images/a%20b.png]][cap]`,
    );
    expect(showRepoImages('{images/a.png}[cap]', 'neorg', 'n/x.norg', CLONE)).toBe(`{${CLONE}/n/images/a.png}[cap]`);
  });

  it.each([
    'https://x.test/a.png',
    'data:image/png;base64,AA',
    'gitnotes://repo-image/a/b/c/d.png',
    '../../outside.png',
  ])('leaves %s alone', (path) => {
    expect(showRepoImages(`![x](${path})`, 'markdown', 'n/x.md', CLONE)).toBe(`![x](${path})`);
  });

  it('does not touch ordinary links', () => {
    expect(showRepoImages('[x](other.md)', 'markdown', 'n/x.md', CLONE)).toBe('[x](other.md)');
  });
});

describe('moveRepoImages', () => {
  it.each([
    ['notes', 'notes/work', 'images/a.png', '../images/a.png'],
    ['notes/work', 'notes', '../images/a.png', 'images/a.png'],
    ['', 'notes', 'images/a%20b.png', '../images/a%20b.png'],
    ['notes', '', 'images/a.png', 'notes/images/a.png'],
    ['notes', 'work', '/pics/a.png', '/pics/a.png'],
    ['notes', 'work', 'https://x.test/a.png', 'https://x.test/a.png'],
  ])('from "%s" to "%s": %s', (from, to, before, after) => {
    expect(moveRepoImages(`![x](${before})`, 'markdown', from, to)).toBe(`![x](${after})`);
  });
});
