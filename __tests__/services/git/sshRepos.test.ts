jest.mock('@/services/StorageService', () => ({
  StorageService: { getSavedRepositories: jest.fn() },
}));

import { StorageService } from '@/services/StorageService';
import { hasSshRepository, isSshRepository } from '@/services/git/sshRepos';
import type { GitRepository } from '@/services/GitService';

const ssh: GitRepository = {
  id: 'ssh:1',
  name: 'notes',
  path: 'git.example.com/me-notes',
  provider: 'ssh',
  remoteUrl: 'git@git.example.com:me/notes.git',
};
const github: GitRepository = { id: 'github:1', name: 'r', path: 'octo/r', provider: 'github' };
const legacy: GitRepository = { id: 'legacy', name: 'old', path: 'octo/old' };

describe('sshRepos', () => {
  beforeEach(() => jest.resetAllMocks());

  describe('isSshRepository', () => {
    it('is true only for the saved SSH repository with that exact path', async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([github, ssh, legacy]);

      await expect(isSshRepository('git.example.com/me-notes')).resolves.toBe(true);
      await expect(isSshRepository('octo/r')).resolves.toBe(false);
      await expect(isSshRepository('octo/old')).resolves.toBe(false);
      await expect(isSshRepository('git.example.com/other')).resolves.toBe(false);
    });

    it('is false when nothing is saved', async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);

      await expect(isSshRepository('git.example.com/me-notes')).resolves.toBe(false);
    });
  });

  describe('hasSshRepository', () => {
    it('is true when any saved repository is SSH', async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([github, ssh]);

      await expect(hasSshRepository()).resolves.toBe(true);
    });

    it('is false for hosted and legacy (provider-less) repositories only', async () => {
      jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([github, legacy]);

      await expect(hasSshRepository()).resolves.toBe(false);
    });
  });
});
