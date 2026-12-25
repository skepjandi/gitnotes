import { fileNameSlug, slugify } from '@/utils/slug';

describe('fileNameSlug', () => {
  it.each([
    ['Buy Milk!!', 'buy-milk'],
    ['Welcome to GitNotēs', 'welcome-to-gitnotēs'],
    ['日記: 十二月', '日記-十二月'],
    ['हिन्दी नोट', 'हिन्दी-नोट'],
    ['../../etc/passwd', 'etc-passwd'],
    ['🎉', 'untitled'],
    ['', 'untitled'],
  ])('%s', (title, expected) => {
    expect(fileNameSlug(title)).toBe(expected);
  });

  it('fits the 255-byte limit of a file name in any script', () => {
    for (const letter of ['a', '日']) {
      const name = `${fileNameSlug(letter.repeat(500))}-12.json`;
      expect(Buffer.byteLength(name)).toBeLessThanOrEqual(255);
    }
  });

  it('gives both Unicode spellings of a letter the same name', () => {
    expect(slugify('Cafe\u0301')).toBe(slugify('Caf\u00e9'));
  });
});
