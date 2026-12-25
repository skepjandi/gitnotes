import { stripPreview } from '@/utils/notePreview';

describe('stripPreview', () => {
  it.each([
    ['wiki links', 'see [[Project Plan]] and [[a/b|the notes]]', 'see Project Plan and the notes'],
    ['images', 'before ![chart](images/a.png) after', 'before after'],
    ['inline code', 'run `yarn test` now', 'run yarn test now'],
    ['prices', 'was $5 today and $10 before', 'was $5 today and $10 before'],
    ['math', 'so $x^2$ holds', 'so holds'],
  ])('%s', (_name, content, expected) => {
    expect(stripPreview(content, 'markdown')).toBe(expected);
  });

  it('keeps org link labels and drops org images', () => {
    expect(stripPreview('[[https://x.test][the site]] and\n[[file:images/a.png]]', 'org')).toBe('the site and');
  });
});
