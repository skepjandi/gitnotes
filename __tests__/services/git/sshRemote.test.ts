import {
  isSshUrl,
  parseHostKeyFailure,
  parseSshKeyImportProblem,
  parseSshPortInput,
  parseSshUrl,
  repoPathForSshUrl,
  SshHostKeyError,
  sshServerKey,
  sshServerKeyOf,
} from '@/services/git/sshRemote';

describe('parseSshUrl', () => {
  it('parses scp-style remotes', () => {
    expect(parseSshUrl('git@github.com:owner/repo.git')).toEqual({
      user: 'git',
      host: 'github.com',
      port: 22,
      path: 'owner/repo.git',
    });
  });

  it('parses ssh:// remotes with a port and keeps the absolute path', () => {
    expect(parseSshUrl('ssh://deploy@Git.Example.com:2222/srv/git/notes.git')).toEqual({
      user: 'deploy',
      host: 'git.example.com',
      port: 2222,
      path: '/srv/git/notes.git',
    });
  });

  it('accepts a remote without a user', () => {
    expect(parseSshUrl('ssh://git.example.com/notes.git')?.user).toBeNull();
  });

  it('accepts bracketed IPv6 hosts', () => {
    expect(parseSshUrl('ssh://git@[2001:db8::1]:2200/notes.git')).toMatchObject({ host: '[2001:db8::1]', port: 2200 });
  });

  it.each([
    'https://github.com/owner/repo.git',
    'http://host/repo',
    'owner/repo',
    'C:\\repos\\notes',
    '/var/repos/notes.git',
    '',
    '   ',
    'ssh://',
    'ssh://host',
    'ssh://host/',
    'ssh://host:99999/notes.git',
    'ssh://host:0/notes.git',
    'ssh://@host/notes.git',
    'ssh://bad host/notes.git',
    // A port written scp-style is read by git as port 22 + a path starting with the digits.
    'git@proxy.example.com:2200/alice/notes.git',
    'proxy.example.com:2200/alice/notes.git',
  ])('rejects %p', (input) => {
    expect(parseSshUrl(input)).toBeNull();
    expect(isSshUrl(input)).toBe(false);
  });
});

describe('sshServerKey', () => {
  it('lower-cases the host and includes the port so one host on two ports is two servers', () => {
    expect(sshServerKey({ host: 'GitHub.com', port: 22 })).toBe('github.com:22');
    expect(sshServerKey({ host: 'github.com', port: 2222 })).toBe('github.com:2222');
  });

  it('derives the key from a URL, or null when it is not SSH', () => {
    expect(sshServerKeyOf('git@GitHub.com:o/r.git')).toBe('github.com:22');
    expect(sshServerKeyOf('https://github.com/o/r')).toBeNull();
  });
});

describe('repoPathForSshUrl', () => {
  it('maps a remote to host/repo without the .git suffix', () => {
    expect(repoPathForSshUrl('git@github.com:owner/repo.git')).toBe('github.com/owner-repo');
  });

  it('keeps repos that share a final segment on one server distinct', () => {
    const a = repoPathForSshUrl('git@host.example:team-a/notes.git');
    const b = repoPathForSshUrl('git@host.example:team-b/notes.git');
    expect(a).not.toBe(b);
  });

  it('puts a non-default port in the owner so two servers on one host stay distinct', () => {
    expect(repoPathForSshUrl('ssh://git@host.example:2222/a/b.git')).toBe('host.example_2222/a-b');
    expect(repoPathForSshUrl('ssh://git@host.example/a/b.git')).toBe('host.example/a-b');
  });

  it('yields exactly one path separator so the clone directory stays owner/repo', () => {
    const path = repoPathForSshUrl('ssh://git@host.example/~/deep/nested/dir/notes.git');
    expect(path?.split('/')).toHaveLength(2);
  });

  it('never produces dot-only or traversal segments', () => {
    expect(repoPathForSshUrl('ssh://git@host.example/../..')).toBeNull();
    expect(repoPathForSshUrl('ssh://git@host.example/..')).toBeNull();
    const path = repoPathForSshUrl('ssh://git@host.example/a/../b.git');
    expect(path).not.toContain('..');
  });

  it('returns null for non-SSH input', () => {
    expect(repoPathForSshUrl('https://github.com/o/r')).toBeNull();
  });

  it('gives a single-label host an owner that can never be a GitHub account', () => {
    expect(repoPathForSshUrl('git@nas:repo.git')).toBe('nas_ssh/repo');
    expect(repoPathForSshUrl('ssh://git@nas:2222/repo.git')).toBe('nas_2222/repo');
  });

  it.each([
    'git@github.com:owner/repo.git',
    'git@nas:repo.git',
    'ssh://git@nas/repo.git',
    'ssh://git@localhost:2222/srv/notes.git',
    'ssh://git@[2001:db8::1]/notes.git',
    'ssh://git@192.168.1.10/notes.git',
    'ssh://git@my-server/notes.git',
  ])('never yields an owner that is a valid GitHub account name (%s)', (url) => {
    const owner = repoPathForSshUrl(url)?.split('/')[0] ?? '';
    // GitHub accounts are alphanumeric with single hyphens; hosted code relies on this
    // to keep SSH repositories away from api.github.com.
    expect(owner).not.toMatch(/^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9]))*$/);
  });
});

describe('parseHostKeyFailure', () => {
  it('decodes an unknown host key refusal', () => {
    const failure = parseHostKeyFailure(
      new Error('git2: GITNOTES_SSH_HOSTKEY unknown host=git.example.com:22 type=ssh-ed25519 fingerprint=SHA256:abc/DEF+123'),
    );
    expect(failure).toEqual({
      kind: 'unknown',
      host: 'git.example.com:22',
      keyType: 'ssh-ed25519',
      fingerprint: 'SHA256:abc/DEF+123',
      expected: null,
    });
  });

  it('decodes a changed host key refusal with the pinned fingerprint', () => {
    const failure = parseHostKeyFailure(
      'GITNOTES_SSH_HOSTKEY changed host=h:22 type=ssh-rsa fingerprint=SHA256:new expected=SHA256:old',
    );
    expect(failure).toMatchObject({ kind: 'changed', fingerprint: 'SHA256:new', expected: 'SHA256:old' });
  });

  it('reads the message from error-like objects', () => {
    expect(
      parseHostKeyFailure({ message: 'GITNOTES_SSH_HOSTKEY unknown host=h:22 type=ssh-ed25519 fingerprint=SHA256:x' }),
    ).not.toBeNull();
  });

  it.each([
    new Error('Permission denied (publickey)'),
    new Error('invalid or unknown remote ssh hostkey'),
    'network down',
    null,
    undefined,
  ])('returns null for unrelated error %p', (error) => {
    expect(parseHostKeyFailure(error)).toBeNull();
  });
});

describe('SshHostKeyError', () => {
  it('names the pinned and presented fingerprints when the key changed', () => {
    const error = new SshHostKeyError({
      kind: 'changed',
      host: 'h:22',
      keyType: 'ssh-ed25519',
      fingerprint: 'SHA256:new',
      expected: 'SHA256:old',
    });
    expect(error.name).toBe('SshHostKeyError');
    expect(error.message).toContain('changed');
    expect(error.message).toContain('SHA256:old');
    expect(error.message).toContain('SHA256:new');
  });

  it('says the server is not trusted yet for a first contact', () => {
    const error = new SshHostKeyError({
      kind: 'unknown',
      host: 'h:22',
      keyType: 'ssh-ed25519',
      fingerprint: 'SHA256:x',
      expected: null,
    });
    expect(error.message).toContain('not trusted yet');
  });
});

describe('parseSshKeyImportProblem', () => {
  it.each(['passphrase_required', 'passphrase_incorrect', 'invalid'] as const)('decodes %s', (problem) => {
    expect(parseSshKeyImportProblem(new Error(`GITNOTES_SSH_KEY ${problem}`))).toBe(problem);
  });

  it('returns null for other errors', () => {
    expect(parseSshKeyImportProblem(new Error('boom'))).toBeNull();
  });
});

describe('parseSshPortInput', () => {
  it.each([['', null], ['  ', null], ['22', 22], [' 2222 ', 2222], ['65535', 65535]])('accepts %p', (input, port) => {
    expect(parseSshPortInput(input)).toEqual({ valid: true, port });
  });

  it.each(['0', '65536', '-1', '22.5', 'abc', '2 2', '123456'])('rejects %p', (input) => {
    expect(parseSshPortInput(input)).toEqual({ valid: false, port: null });
  });
});
