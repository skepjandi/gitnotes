import { GitFsService } from '@/services/git/GitFsService';

const mockRepo: Record<string, string[] | 'file'> = {
  '/docs/GitNotes/me/notes': ['100% done?.md', 'C#', 'broken-link', 'ok.md'],
  '/docs/GitNotes/me/notes/C#': ['日記.md'],
  '/docs/GitNotes/me/notes/100% done?.md': 'file',
  '/docs/GitNotes/me/notes/C#/日記.md': 'file',
  '/docs/GitNotes/me/notes/ok.md': 'file',
};
const mockEntry = (uri: string) => mockRepo[decodeURIComponent(new URL(uri).pathname)];

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  EncodingType: { Base64: 'base64' },
  getInfoAsync: jest.fn(async (uri: string) => {
    const entry = mockEntry(uri);
    return { exists: entry !== undefined, isDirectory: Array.isArray(entry) };
  }),
  readDirectoryAsync: jest.fn(async (uri: string) => mockEntry(uri)),
}));

jest.mock('@/services/git/engine/GitEngine', () => ({}));

it('lists files whose names hold URI characters and skips unreadable links', async () => {
  const tree = await GitFsService.listTree({ repoPath: 'me/notes', ref: 'main' });

  expect(tree.filter((entry) => entry.type === 'blob').map((entry) => entry.path)).toEqual([
    '100% done?.md',
    'C#/日記.md',
    'ok.md',
  ]);
});
