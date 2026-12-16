import { formatSyncError } from '@/services/git/formatSyncError';

describe('formatSyncError', () => {
  it('uses provider-neutral guidance for rejected credentials', () => {
    const message = formatSyncError('bad credentials');

    expect(message).toContain('provider rejected the token');
    expect(message).not.toContain('GitHub');
    expect(message).not.toContain('ghp_');
  });

  it('explains how to recover from missing repository access', () => {
    const message = formatSyncError('403');

    expect(message).toContain('repository access');
    expect(message).toContain('write permissions');
    expect(message).not.toContain('GitHub');
  });

  it('keeps generic sync fallbacks provider-neutral', () => {
    expect(formatSyncError(undefined)).toBe('Sync failed');
    expect(formatSyncError(undefined, 'delete')).toBe("Couldn't delete from the remote");
  });

  it('gives remote-change recovery guidance without naming a provider', () => {
    const message = formatSyncError('non-fast-forward');

    expect(message).toContain('Pull and try again');
    expect(message).not.toContain('GitHub');
  });
  describe('SSH host keys', () => {
    const unknown = 'git2 error: GITNOTES_SSH_HOSTKEY unknown host=h:22 type=ssh-ed25519 fingerprint=SHA256:abc';
    const changed = 'GITNOTES_SSH_HOSTKEY changed host=h:22 type=ssh-ed25519 fingerprint=SHA256:new expected=SHA256:old';

    it('asks the user to confirm the fingerprint when the server is not trusted yet', () => {
      const message = formatSyncError(unknown);

      expect(message).toContain("isn't trusted yet");
      expect(message).not.toContain('SSH key not recognized');
    });

    it('warns that the server identity changed and nothing was synced', () => {
      const message = formatSyncError(changed);

      expect(message).toContain('changed');
      expect(message).toContain('nothing was synced');
      expect(message).not.toContain("isn't trusted yet");
    });

    it('reports the typed host-key error text as a changed key, not an unknown one', () => {
      expect(formatSyncError('SSH host key for h:22 changed (pinned SHA256:old, server presented SHA256:new). Not connecting.')).toContain(
        'changed',
      );
    });

    it('reports the typed untrusted-host error text as not trusted yet', () => {
      expect(formatSyncError('SSH host key for h:22 is not trusted yet (SHA256:abc).')).toContain("isn't trusted yet");
    });

    it('still reports a plain auth failure as a key problem', () => {
      expect(formatSyncError('Permission denied (publickey)')).toContain('SSH key not recognized');
    });
  });
});
