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
});
