import * as FileSystem from 'expo-file-system/legacy';

import type { Note } from '@/models/Note';
import { embedNoteImages, storeNoteImages } from '@/services/noteImageStorage';

jest.mock('expo-file-system/legacy', () => ({
  EncodingType: { Base64: 'base64' },
  getInfoAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(async () => undefined),
  copyAsync: jest.fn(async () => undefined),
  readAsStringAsync: jest.fn(async () => 'QUJD'),
}));
jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: { workingTreeUri: ({ repoPath }: { repoPath: string }) => `file:///clones/${repoPath}` },
}));

const PICKED = 'file:///data/cache/ImagePicker/1F-2.jpg';
const STORED = 'file:///clones/me/notes/notes/images/1F-2.jpg';
let existing: string[];

const store = (content: string, format: Note['format'] = 'markdown', filePath = 'notes/a.md') =>
  storeNoteImages({ content, format, repoPath: 'me/notes', filePath });

describe('storeNoteImages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    existing = [PICKED];
    jest
      .mocked(FileSystem.getInfoAsync)
      .mockImplementation(async (uri) => ({ exists: existing.includes(uri) }) as FileSystem.FileInfo);
  });

  it('copies a picked photo into the repository and links it relatively', async () => {
    await expect(store(`Hi\n![pic](${PICKED})\n`)).resolves.toBe('Hi\n![pic](images/1F-2.jpg)\n');

    expect(FileSystem.copyAsync).toHaveBeenCalledWith({ from: PICKED, to: STORED });
  });

  it.each([
    ['org' as const, `[[file:${PICKED}]][pic]`, '[[file:images/1F-2.jpg]][pic]'],
    ['neorg' as const, `{${PICKED}}[pic]`, '{images/1F-2.jpg}[pic]'],
  ])('handles %s', async (format, before, after) => {
    await expect(store(before, format)).resolves.toBe(after);
  });

  it('does not copy again when the same draft is saved twice', async () => {
    existing = [STORED];

    await expect(store(`![pic](${PICKED})`)).resolves.toBe('![pic](images/1F-2.jpg)');
    expect(FileSystem.copyAsync).not.toHaveBeenCalled();
  });

  it('keeps the reference of a photo that is already gone', async () => {
    existing = [];

    await expect(store(`![pic](${PICKED})`)).resolves.toBe(`![pic](${PICKED})`);
  });

  it('fails instead of saving a note without its photo', async () => {
    jest.mocked(FileSystem.copyAsync).mockRejectedValueOnce(new Error('disk full'));

    await expect(store(`![pic](${PICKED})`)).rejects.toThrow('disk full');
  });

  it('does nothing for a note without device images', async () => {
    const content = '![a](images/a.png) ![b](https://x.test/b.png)';

    await expect(store(content)).resolves.toBe(content);
    expect(FileSystem.makeDirectoryAsync).not.toHaveBeenCalled();
  });
});

describe('embedNoteImages', () => {
  it('inlines images stored beside the note', async () => {
    const note = { repo: 'me/notes', filePath: 'notes/a.md', format: 'markdown', content: '![a](images/a.png)' } as Note;

    await expect(embedNoteImages(note)).resolves.toBe('![a](data:image/png;base64,QUJD)');
    expect(FileSystem.readAsStringAsync).toHaveBeenCalledWith('file:///clones/me/notes/notes/images/a.png', {
      encoding: 'base64',
    });
  });
});
