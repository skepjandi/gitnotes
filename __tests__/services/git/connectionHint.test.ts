import { connectionHint, isUnreachableHostError, withConnectionHint } from '@/services/git/connectionHint';

describe('connectionHint', () => {
  it.each([
    'Call to function gitengine.clone has been rejected. -> Caused by git error: failed to connect to proxy.example.com: Connection timed out',
    'failed to connect to localhost: Connection refused; class=Os (2)',
    'failed to resolve address for git.example.com/api/v1',
  ])('recognizes %p as an unreachable server', (message) => {
    expect(isUnreachableHostError(message)).toBe(true);
  });

  it.each(['authentication failed', 'repository not found', 'HTTP 403', 'Packfile trailer mismatch'])(
    'leaves %p alone',
    (message) => {
      expect(isUnreachableHostError(message)).toBe(false);
      expect(withConnectionHint(message, { ssh: true, sshPortConfigurable: true })).toBe(message);
    },
  );

  it('explains the separate SSH port and where to set it for Gitea / Forgejo', () => {
    const hint = connectionHint({ ssh: true, sshPortConfigurable: true });

    expect(hint).toContain('own port');
    expect(hint).toContain('Settings');
    expect(hint).toContain('Netbird');
    expect(hint).toContain('switch SSH off');
  });

  it('does not send other providers to a setting that does not exist', () => {
    expect(connectionHint({ ssh: true, sshPortConfigurable: false })).not.toContain('Settings under this host');
  });

  it('tells HTTPS users to check the VPN/proxy and the host URL', () => {
    const hint = connectionHint({ ssh: false, sshPortConfigurable: true });

    expect(hint).toContain('VPN or proxy');
    expect(hint).toContain('/api/v1');
    expect(hint).not.toContain('SSH');
  });

  it('appends the hint and keeps the original error text', () => {
    const raw = 'failed to connect to proxy.example.com: Connection timed out';
    const message = withConnectionHint(raw, { ssh: true, sshPortConfigurable: true });

    expect(message.startsWith(raw)).toBe(true);
    expect(message).toContain("Couldn't reach the SSH server");
  });

  describe('SSH login rejected', () => {
    const ctx = { ssh: true, sshPortConfigurable: false };

    it.each([
      'git error: remote rejected authentication: Failed getting response; class=Ssh (23); code=Auth (-16)',
      'git error: failed to start SSH session: Failed getting banner; class=Ssh (23)',
      'git error: authentication required but no callback set; class=Ssh (23); code=Auth (-16)',
      'git@host: Permission denied (publickey).',
    ])('adds the key / passphrase / git@ checklist to %p', (raw) => {
      const message = withConnectionHint(raw, ctx);

      expect(message.startsWith(raw)).toBe(true);
      expect(message).toContain('SSH / GPG Keys');
      expect(message).toContain('passphrase');
      expect(message).toContain('git@');
      expect(message).toContain('SSH connection or login failed');
      expect(message).toContain('reverse proxy or VPN');
      expect(message).not.toContain('refused the login');
    });

    it('leaves HTTPS auth failures and unrelated SSH errors alone', () => {
      expect(withConnectionHint('git error: remote rejected authentication', { ssh: false, sshPortConfigurable: false })).toBe(
        'git error: remote rejected authentication',
      );
      expect(withConnectionHint('git error: object not found', ctx)).toBe('git error: object not found');
    });

    it('still explains an unreachable host rather than a login failure', () => {
      const message = withConnectionHint('failed to connect to host: Connection refused', ctx);

      expect(message).toContain("Couldn't reach the SSH server");
      expect(message).not.toContain('SSH / GPG Keys');
    });
  });
});
