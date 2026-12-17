import * as FileSystem from 'expo-file-system/legacy';

import * as GitEngine from '@/services/git/engine/GitEngine';
import { CloneSyncService } from '@/services/cloneSyncServiceImpl';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  makeDirectoryAsync: jest.fn(),
  writeAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

const mockDirectory = { exists: true, list: jest.fn(() => [] as { name: string }[]) };
const MockDirectory = jest.fn((_uri: string) => mockDirectory);
jest.mock('expo-file-system', () => ({
  Directory: function Directory(uri: string) {
    return MockDirectory(uri);
  },
}));

jest.mock('@/services/git/engine/GitEngine', () => ({
  stage: jest.fn(),
  remove: jest.fn(),
}));

describe('CloneSyncService.save', () => {
  it('writes clone-mode saves without staging them', async () => {
    const result = await CloneSyncService.save({
      repoPath: 'owner/repo',
      branch: 'main',
      filePath: 'notes/example.md',
      content: '# Example',
      message: 'Update example',
      intent: 'upsert',
    });

    expect(result).toEqual({ success: true });
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///documents/GitNotes/owner/repo/notes/example.md',
      '# Example',
    );
    expect(GitEngine.stage).not.toHaveBeenCalled();
  });

  it('deletes clone-mode files without staging the deletion', async () => {
    const result = await CloneSyncService.save({
      repoPath: 'owner/repo',
      branch: 'main',
      filePath: 'notes/example.md',
      message: 'Delete example',
      intent: 'delete',
    });

    expect(result).toEqual({ success: true });
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith(
      'file:///documents/GitNotes/owner/repo/notes/example.md',
      { idempotent: true },
    );
    expect(GitEngine.remove).not.toHaveBeenCalled();
  });

  it('rejects file paths that escape the clone directory', async () => {
    const result = await CloneSyncService.save({
      repoPath: 'owner/repo',
      branch: 'main',
      filePath: '../outside.json',
      message: 'Delete outside file',
      intent: 'delete',
    });

    expect(result).toEqual({ success: false, error: 'Missing filePath' });
    expect(FileSystem.deleteAsync).not.toHaveBeenCalledWith(
      expect.stringContaining('outside.json'),
      expect.anything(),
    );
  });
});

describe('CloneSyncService.listFolderFiles', () => {
  beforeEach(() => {
    MockDirectory.mockClear();
    mockDirectory.exists = true;
    mockDirectory.list.mockReset();
    mockDirectory.list.mockReturnValue([]);
  });

  it('lists the working-tree folder as repo-relative paths', async () => {
    mockDirectory.list.mockReturnValue([{ name: 'untitled.md' }, { name: 'a.md' }]);

    const files = await CloneSyncService.listFolderFiles('owner/repo', 'notes/');

    expect(MockDirectory).toHaveBeenCalledWith('file:///documents/GitNotes/owner/repo/notes');
    expect(files).toEqual(['notes/untitled.md', 'notes/a.md']);
  });

  it('lists the repo root for an empty folder path', async () => {
    mockDirectory.list.mockReturnValue([{ name: 'untitled.md' }]);

    const files = await CloneSyncService.listFolderFiles('owner/repo', '');

    expect(MockDirectory).toHaveBeenCalledWith('file:///documents/GitNotes/owner/repo');
    expect(files).toEqual(['untitled.md']);
  });

  it('returns an empty list when the folder does not exist yet', async () => {
    mockDirectory.exists = false;

    await expect(CloneSyncService.listFolderFiles('owner/repo', 'notes')).resolves.toEqual([]);
    expect(mockDirectory.list).not.toHaveBeenCalled();
  });

  it('propagates read errors instead of reporting an empty folder', async () => {
    mockDirectory.list.mockImplementation(() => {
      throw new Error('EACCES');
    });

    await expect(CloneSyncService.listFolderFiles('owner/repo', 'notes')).rejects.toThrow('EACCES');
  });
});
