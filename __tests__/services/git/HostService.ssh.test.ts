jest.mock('@/services/git/gitHostFactory', () => ({
  getGitHostService: jest.fn(),
}));

import { getGitHostService } from '@/services/git/gitHostFactory';
import { HostService } from '@/services/git/HostService';

describe('HostService for SSH repositories', () => {
  beforeEach(() => jest.clearAllMocks());

  const repo = { provider: 'ssh', path: 'git.example.com/me-notes', remoteUrl: 'git@git.example.com:me/notes.git' };

  it('reports no pull requests without asking any hosting API', async () => {
    await expect(HostService.listPullRequests(repo)).resolves.toEqual({ ok: true, data: [] });
    expect(getGitHostService).not.toHaveBeenCalled();
  });

  it('reports no issues without asking any hosting API', async () => {
    await expect(HostService.listIssues(repo)).resolves.toEqual({ ok: true, data: [] });
    expect(getGitHostService).not.toHaveBeenCalled();
  });

  it('still asks the hosting API for a hosted repository', async () => {
    const listPullRequests = jest.fn().mockResolvedValue([]);
    jest.mocked(getGitHostService).mockReturnValue({ listPullRequests } as never);

    await HostService.listPullRequests({ provider: 'github', full_name: 'octo/notes' });

    expect(getGitHostService).toHaveBeenCalledWith('github');
    expect(listPullRequests).toHaveBeenCalledWith('octo', 'notes', 'open');
  });
});
