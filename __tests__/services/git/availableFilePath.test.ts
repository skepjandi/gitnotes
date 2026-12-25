import { CloneSyncService } from '@/services/cloneSyncServiceImpl';
import { findAvailableFilePath } from '@/services/git/availableFilePath';

jest.mock('@/services/cloneSyncServiceImpl', () => ({
  CloneSyncService: { listFolderFiles: jest.fn() },
}));

const listFolderFiles = jest.mocked(CloneSyncService.listFolderFiles);

describe('findAvailableFilePath', () => {
  it.each([
    ['keeps a free path', ['notes/other.md'], 'notes/meeting.md', 'notes/meeting.md'],
    ['numbers a taken path', ['notes/meeting.md'], 'notes/meeting.md', 'notes/meeting-1.md'],
    ['skips taken numbers', ['notes/meeting.md', 'notes/meeting-1.md'], 'notes/meeting.md', 'notes/meeting-2.md'],
    ['ignores case', ['notes/Meeting.md'], 'notes/meeting.md', 'notes/meeting-1.md'],
    ['does not clash across extensions', ['notes/meeting.org'], 'notes/meeting.md', 'notes/meeting.md'],
    ['keeps the untitled1 naming', ['notes/untitled.md'], 'notes/untitled.md', 'notes/untitled1.md'],
    ['handles the repo root', ['readme.md'], 'readme.md', 'readme-1.md'],
  ])('%s', async (_label, files, desired, expected) => {
    listFolderFiles.mockResolvedValue(files);

    await expect(findAvailableFilePath('u/r', desired)).resolves.toBe(expected);
  });

  it('rejects when the folder cannot be read', async () => {
    listFolderFiles.mockRejectedValue(new Error('EACCES'));

    await expect(findAvailableFilePath('u/r', 'notes/a.md')).rejects.toThrow('EACCES');
  });
});
