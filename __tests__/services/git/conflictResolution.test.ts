import * as FileSystem from 'expo-file-system/legacy';

import * as GitEngine from '@/services/git/engine/GitEngine';
import { CommitService } from '@/services/git/CommitService';
import { syncNow } from '@/services/git/manualSync';
import {
  getConflictChoiceContent,
  hasConflictMarkers,
  readMergedFile,
  resolveConflictAndSync,
} from '@/services/git/conflictResolution';

jest.mock('expo-file-system/legacy', () => ({
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
  deleteAsync: jest.fn(),
}));

jest.mock('@/services/git/engine/GitEngine', () => ({
  markConflictResolved: jest.fn(),
  conflicts: jest.fn(async () => []),
  remove: jest.fn(),
  commit: jest.fn(),
  push: jest.fn(),
}));

jest.mock('@/services/git/CommitService', () => ({
  CommitService: { resolveAuthor: jest.fn() },
}));

jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: { workingTreeUri: jest.fn(() => 'file:///repo') },
}));

jest.mock('@/services/git/manualSync', () => ({
  syncNow: jest.fn(),
}));

describe('conflictResolution', () => {
  it('builds marker-free content for ours, theirs, and both choices', () => {
    const blobs = { ours: 'local', theirs: 'remote', base: 'common' };

    expect(getConflictChoiceContent(blobs, 'ours')).toBe('local');
    expect(getConflictChoiceContent(blobs, 'theirs')).toBe('remote');
    expect(getConflictChoiceContent(blobs, 'both')).toBe('local\nremote');
    expect(getConflictChoiceContent(blobs, 'edit')).toContain('<<<<<<< ours');
  });

  describe('with the file Git merged', () => {
    const merged = '# Plan\n\n<<<<<<< HEAD\nmine\n=======\nyours\n>>>>>>> main\n\nadded elsewhere\n';
    const blobs = { path: 'notes/a.md', ours: '# Plan\n\nmine\n', theirs: '# Plan\n\nyours\n\nadded elsewhere\n' };

    it('applies a choice only to the passages that collide', () => {
      expect(getConflictChoiceContent(blobs, 'ours', merged)).toBe('# Plan\n\nmine\n\nadded elsewhere\n');
      expect(getConflictChoiceContent(blobs, 'theirs', merged)).toBe('# Plan\n\nyours\n\nadded elsewhere\n');
      expect(getConflictChoiceContent(blobs, 'both', merged)).toBe('# Plan\n\nmine\nyours\n\nadded elsewhere\n');
      expect(getConflictChoiceContent(blobs, 'edit', merged)).toBe(
        '# Plan\n\n<<<<<<< ours\nmine\n=======\nyours\n>>>>>>> theirs\n\nadded elsewhere\n',
      );
    });

    it('handles several passages and a side without text', () => {
      const two = 'a\n<<<<<<< HEAD\n=======\nb\n>>>>>>> main\nc\r\n<<<<<<< HEAD\r\nd\r\n=======\r\ne\r\n>>>>>>> main';
      expect(getConflictChoiceContent(blobs, 'ours', two)).toBe('a\nc\r\nd\r\n');
      expect(getConflictChoiceContent(blobs, 'theirs', two)).toBe('a\nb\nc\r\ne\r\n');
      expect(hasConflictMarkers(getConflictChoiceContent(blobs, 'both', two))).toBe(false);
    });

    it.each([
      ['a merged note', 'notes/a.md', blobs, merged, merged],
      ['JSON', 'todos/a.json', blobs, merged, null],
      ['a file without markers', 'notes/a.md', blobs, blobs.ours, null],
      ['a note with a line like a marker', 'notes/a.md', { ...blobs, ours: 'Title\n=======\n' }, merged, null],
    ])('reads %s', async (_name, path, sides, content, expected) => {
      jest.mocked(FileSystem.readAsStringAsync).mockResolvedValue(content);
      await expect(readMergedFile('file:///repo', path, sides)).resolves.toBe(expected);
    });
  });

  describe('resolving one file', () => {
    const repo = { id: 'repo-1', path: 'owner/repo', name: 'repo', branch: 'main' };

    beforeEach(() => {
      jest.clearAllMocks();
      (CommitService.resolveAuthor as jest.Mock).mockResolvedValue({ name: 'Test User', email: 'test@example.com' });
      (GitEngine.push as jest.Mock).mockResolvedValue({ ok: true });
      (syncNow as jest.Mock).mockResolvedValue({ ok: true });
    });

    it('waits with the commit while other files are in conflict', async () => {
      (GitEngine.conflicts as jest.Mock).mockResolvedValueOnce([{ path: 'notes/b.md' }]);
      await expect(resolveConflictAndSync(repo, 'notes/a.md', 'text')).resolves.toBe(1);
      expect(GitEngine.markConflictResolved).toHaveBeenCalledWith('file:///repo', 'notes/a.md');
      expect(GitEngine.commit).not.toHaveBeenCalled();
    });

    it('deletes a file that was deleted on the chosen side', async () => {
      await expect(resolveConflictAndSync(repo, 'notes/a.md', null)).resolves.toBe(0);
      expect(FileSystem.deleteAsync).toHaveBeenCalledWith('file:///repo/notes/a.md', { idempotent: true });
      expect(GitEngine.remove).toHaveBeenCalledWith('file:///repo', ['notes/a.md']);
      expect(FileSystem.writeAsStringAsync).not.toHaveBeenCalled();
      expect(GitEngine.commit).toHaveBeenCalled();
    });
  });

  it('writes, stages, commits, pushes, then pulls the resolved repository', async () => {
    jest.clearAllMocks();
    (CommitService.resolveAuthor as jest.Mock).mockResolvedValue({ name: 'Test User', email: 'test@example.com' });
    (GitEngine.push as jest.Mock).mockResolvedValue({ ok: true, pushed: 1 });
    (syncNow as jest.Mock).mockResolvedValue({ ok: true });

    await resolveConflictAndSync(
      { id: 'repo-1', path: 'owner/repo', name: 'repo', branch: 'main' },
      'notes/readme.md',
      'resolved content',
    );

    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'file:///repo/notes/readme.md',
      'resolved content',
    );
    expect(GitEngine.markConflictResolved).toHaveBeenCalledWith('file:///repo', 'notes/readme.md');
    expect(GitEngine.commit).toHaveBeenCalledWith(
      'file:///repo',
      'Resolve conflict: notes/readme.md',
      { name: 'Test User', email: 'test@example.com' },
    );
    expect(GitEngine.push).toHaveBeenCalledWith('file:///repo', 'origin', 'repo-1');
    expect(syncNow).toHaveBeenCalledWith({ repos: ['owner/repo'], source: 'manual' });

    const operationOrder = [
      FileSystem.writeAsStringAsync,
      GitEngine.markConflictResolved,
      GitEngine.commit,
      GitEngine.push,
      syncNow,
    ].map((operation) => (operation as jest.Mock).mock.invocationCallOrder[0]);
    expect(operationOrder).toEqual([...operationOrder].sort((left, right) => left - right));
  });
});
