/**
 * Arbitrary-host SSH repositories are stored under a host-derived owner such
 * as `127.0.0.1_2222`. GitHub account names can never contain `.` or `_`, so
 * the HTTP layer must refuse such owners instead of sending the SSH server's
 * name and path to api.github.com.
 */
import http from '@/services/http';
import AuthService from '@/services/AuthService';
import { AccountStorage } from '@/services/AccountStorage';
import { GitHubService } from '@/services/GitHubService';

jest.mock('@/services/http');
jest.mock('@/services/AuthService');
jest.mock('@/services/AccountStorage');

const mockHttp = http as jest.Mocked<typeof http>;
const mockAuth = AuthService as jest.Mocked<typeof AuthService>;
const mockStorage = AccountStorage as jest.Mocked<typeof AccountStorage>;

const TOKEN = { tokenOverride: 'ghp_test' };

describe('GitHubService owner guard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, 'warn').mockReturnValue();
    mockAuth.listAccountSummaries.mockResolvedValue([]);
    mockStorage.getOAuthCredential.mockResolvedValue(null);
    mockHttp.request.mockResolvedValue({ data: { type: 'file', content: 'aGk=' } } as never);
    mockHttp.get.mockResolvedValue({ data: [], headers: {} } as never);
  });

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['dotted host', '127.0.0.1_2222'],
    ['hostname', 'git.example.com'],
    ['underscore only', 'nas_ssh'],
    ['IPv6-derived', '2001-db8-1_ssh'],
  ])('never sends a repo request for an SSH owner (%s)', async (_label, owner) => {
    await expect(GitHubService.getFileContent(owner, 'me-notes', 'a.md', undefined, TOKEN)).resolves.toBeNull();

    expect(mockHttp.request).not.toHaveBeenCalled();
    expect(mockHttp.get).not.toHaveBeenCalled();
  });

  it.each(['octocat', 'my-org', 'A1', 'a-b-c-1'])('still sends requests for the valid GitHub owner %s', async (owner) => {
    await expect(GitHubService.getFileContent(owner, 'notes', 'a.md', undefined, TOKEN)).resolves.toBe('hi');

    expect(mockHttp.request).toHaveBeenCalledWith(
      expect.objectContaining({ url: expect.stringContaining(`/repos/${owner}/notes/contents/a.md`) }),
    );
  });

  it('allows dots and underscores in the repository name, which GitHub permits', async () => {
    await expect(GitHubService.getFileContent('octocat', 'my.repo_name', 'a.md', undefined, TOKEN)).resolves.toBe('hi');

    expect(mockHttp.request).toHaveBeenCalled();
  });

  it.each(['-leading', 'trailing-', 'double--hyphen'])('refuses the malformed owner %s', async (owner) => {
    await expect(GitHubService.getFileContent(owner, 'notes', 'a.md', undefined, TOKEN)).resolves.toBeNull();

    expect(mockHttp.request).not.toHaveBeenCalled();
  });
});
