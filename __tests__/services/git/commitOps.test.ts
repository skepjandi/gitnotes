import { commitRename, commitWrite } from '../../../src/services/git/commitOps';
import * as GitEngine from '../../../src/services/git/engine/GitEngine';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: true })),
  makeDirectoryAsync: jest.fn(async () => undefined),
  writeAsStringAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
}));

jest.mock('../../../src/services/git/gitFs', () => ({ makeGitFs: jest.fn(() => ({})) }));
jest.mock('../../../src/services/git/GitFsService', () => ({ repairHeadRef: jest.fn(async () => undefined) }));
jest.mock('../../../src/stores/gitActivityStore', () => ({
  useGitActivityStore: { getState: () => ({ incrementRevision: jest.fn() }) },
}));
jest.mock('../../../src/services/git/engine/GitEngine', () => ({
  repoInfo: jest.fn(async () => ({ currentBranch: 'main' })),
  stage: jest.fn(async () => undefined),
  remove: jest.fn(async () => undefined),
  statuses: jest.fn(async () => [{ path: 'notes/a.md', status: 'Modified' }]),
  commit: jest.fn(async () => ({ id: 'abc123' })),
}));

describe('commitOps author fallbacks', () => {
  beforeEach(() => jest.clearAllMocks());

  it('commitWrite never hands libgit2 an empty email', async () => {
    const result = await commitWrite({
      repo: 'owner/repo',
      branch: 'main',
      filePath: 'notes/a.md',
      content: 'hello',
      message: 'Update note',
      author: { name: 'octocat', email: '' },
    });

    expect(result).toEqual({ success: true, oid: 'abc123' });
    expect(GitEngine.commit).toHaveBeenCalledWith(expect.any(String), 'Update note', {
      name: 'octocat',
      email: 'gitnotes@local',
    });
  });

  it('commitRename never hands libgit2 an empty email', async () => {
    const result = await commitRename({
      repo: 'owner/repo',
      branch: 'main',
      prevFilePath: 'notes/old.md',
      filePath: 'notes/a.md',
      content: 'hello',
      message: 'Rename note',
      author: { name: '', email: '' },
    });

    expect(result.success).toBe(true);
    expect(GitEngine.commit).toHaveBeenCalledWith(expect.any(String), 'Rename note', {
      name: 'GitNotes',
      email: 'gitnotes@local',
    });
  });
});
