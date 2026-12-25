import { GitFsService } from '@/services/git/GitFsService';
import * as GitEngine from '@/services/git/engine/GitEngine';

const REPO = 'file:///docs/GitNotes/me/notes';
const PACKS = `${REPO}/.git/objects/pack`;
const mockFiles = new Map<string, string>();
const mockMoves: string[] = [];

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn(async (uri: string) => {
    const isDirectory = [...mockFiles.keys()].some((path) => path.startsWith(`${uri}/`));
    return { exists: isDirectory || mockFiles.has(uri), isDirectory };
  }),
  makeDirectoryAsync: jest.fn(async () => undefined),
  readDirectoryAsync: jest.fn(async (uri: string) => [
    ...new Set(
      [...mockFiles.keys()].filter((path) => path.startsWith(`${uri}/`)).map((path) => path.slice(uri.length + 1).split('/')[0]),
    ),
  ]),
  moveAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
    mockFiles.set(to, mockFiles.get(from)!);
    mockFiles.delete(from);
    mockMoves.push(to.split('/').pop()!);
  }),
  deleteAsync: jest.fn(async (uri: string) => {
    for (const path of [...mockFiles.keys()]) if (path === uri || path.startsWith(`${uri}/`)) mockFiles.delete(path);
  }),
}));
jest.mock('@/services/StorageService', () => ({ StorageService: { getSavedRepositories: jest.fn(async () => []) } }));
jest.mock('@/services/AccountStorage', () => ({ AccountStorage: {} }));
jest.mock('@/services/git/conflictResolution', () => ({ autoMergeCrdtConflicts: jest.fn() }));
jest.mock('@/services/git/lfs', () => ({ LfsService: { scanRepo: jest.fn(async () => undefined) } }));
jest.mock('@/services/git/engine/GitEngine', () => ({ clone: jest.fn(), pull: jest.fn(), fetch: jest.fn() }));

const opts = { repoPath: 'me/notes', branch: 'main', repoId: 'r1' };

/** What exists only on this device. */
const own = {
  [`${REPO}/notes/draft.md`]: 'not committed',
  [`${REPO}/.git/index`]: 'index',
  [`${REPO}/.git/objects/46/c732`]: 'unpushed commit',
};

function fill(files: Record<string, string>) {
  mockFiles.clear();
  for (const [path, content] of Object.entries(files)) mockFiles.set(path, content);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockMoves.length = 0;
  GitFsService.__resetCloneDedupForTest();
  jest.mocked(GitEngine.clone).mockImplementation(async (_url, dest) => {
    mockFiles.set(`${dest}/notes/draft.md`, 'server version');
    mockFiles.set(`${dest}/.git/objects/pack/pack-1.idx`, 'fresh index');
    mockFiles.set(`${dest}/.git/objects/pack/pack-1.pack`, 'fresh pack');
    return dest;
  });
});

describe('a failed pull', () => {
  it.each(['Authentication failed', 'network timeout', 'object not found', 'repository is locked'])(
    'leaves the history alone (%s)',
    async (message) => {
      const before = { ...own, [`${PACKS}/pack-1.pack`]: 'history', [`${PACKS}/pack-1.idx`]: 'history index' };
      fill(before);
      jest.mocked(GitEngine.pull).mockRejectedValue(new Error(message));

      await expect(GitFsService.pullWithFastForward(opts)).resolves.toMatchObject({ ok: false, error: message });
      expect(Object.fromEntries(mockFiles)).toEqual(before);
    },
  );

  it('leaves it alone when only fetching', async () => {
    fill({ [`${PACKS}/pack-1.pack`]: 'history' });
    jest.mocked(GitEngine.fetch).mockRejectedValue(new Error('object not found'));

    await expect(GitFsService.fetch(opts)).rejects.toThrow('object not found');
    expect(mockFiles.has(`${PACKS}/pack-1.pack`)).toBe(true);
  });
});

describe('restoreMissingObjects', () => {
  it('adds the packs of a fresh clone and keeps everything that is only on this device', async () => {
    fill(own);
    await GitFsService.restoreMissingObjects(opts);

    expect(Object.fromEntries(mockFiles)).toEqual({
      ...own,
      [`${PACKS}/pack-1.pack`]: 'fresh pack',
      [`${PACKS}/pack-1.idx`]: 'fresh index',
    });
    // Git finds a pack through its index, so the pack has to be there first.
    expect(mockMoves).toEqual(['pack-1.pack', 'pack-1.idx']);
  });

  it('changes nothing when the server cannot be reached, and can be tried again', async () => {
    fill(own);
    jest.mocked(GitEngine.clone).mockRejectedValueOnce(new Error('network'));

    await expect(GitFsService.restoreMissingObjects(opts)).rejects.toThrow('network');
    expect(Object.fromEntries(mockFiles)).toEqual(own);
    await GitFsService.restoreMissingObjects(opts);
    expect(mockFiles.has(`${PACKS}/pack-1.pack`)).toBe(true);
  });

  it('downloads once for simultaneous callers, and not again when that did not help', async () => {
    fill(own);
    await Promise.all([GitFsService.restoreMissingObjects(opts), GitFsService.restoreMissingObjects(opts)]);
    await expect(GitFsService.restoreMissingObjects(opts)).rejects.toThrow('still on this device');
    expect(GitEngine.clone).toHaveBeenCalledTimes(1);
  });
});
