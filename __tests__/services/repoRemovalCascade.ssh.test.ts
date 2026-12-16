import type { GitRepository } from '@/services/GitService';
import { reposAffectedByRemovedCredential, reposAffectedByRemovedHosts } from '@/services/git/repoRemovalCascade';

const sshRepo: GitRepository = {
  id: 'ssh:1',
  name: 'notes',
  path: 'git.example.com/me-notes',
  provider: 'ssh',
  remoteUrl: 'git@git.example.com:me/notes.git',
};
const githubRepo: GitRepository = { id: 'github:1', name: 'r', path: 'octo/r', provider: 'github' };

describe('repo removal cascade with SSH repositories', () => {
  it('never removes an SSH repository when the last GitHub host is removed', () => {
    const affected = reposAffectedByRemovedHosts(
      [sshRepo, githubRepo],
      [{ id: 'account:github:default', provider: 'github' }],
      new Map([['github', 1]]),
    );

    expect(affected.map((repo) => repo.id)).toEqual(['github:1']);
  });

  it('never removes an SSH repository for any removed provider, however many accounts remain', () => {
    for (const provider of ['github', 'gitlab', 'gitea', 'forgejo'] as const) {
      const affected = reposAffectedByRemovedHosts([sshRepo], [{ id: `host:${provider}`, provider }], new Map([[provider, 1]]));
      expect(affected).toEqual([]);
    }
  });

  it('leaves SSH repositories alone when a host credential is removed', () => {
    const affected = reposAffectedByRemovedCredential([sshRepo, githubRepo], 'host-1', {
      hasHostWideCredential: false,
      appRepositories: [],
    });

    expect(affected).toEqual([]);
  });
});
