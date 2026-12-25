import { AccountStorage } from '@/services/AccountStorage';
import AuthService from '@/services/AuthService';
import { GitHubService } from '@/services/GitHubService';
import { setAuthToken } from '@/services/http';

jest.mock('@/services/AuthService', () => ({
  __esModule: true,
  default: { getToken: jest.fn(), listAccountSummaries: jest.fn(async () => []) },
}));
jest.mock('@/services/AccountStorage', () => ({
  AccountStorage: {
    getActiveHostConnection: jest.fn(),
    listHostConnections: jest.fn(),
    getHostToken: jest.fn(),
    getGitHubAppCredential: jest.fn(),
    getOAuthCredential: jest.fn(async () => null),
  },
}));
jest.mock('@/services/http', () => ({ __esModule: true, default: {}, setAuthToken: jest.fn(), clearAuthToken: jest.fn() }));

const host = (accountId: string, provider: string) =>
  ({ id: `${accountId}:${provider}`, accountId, provider, hostUserId: 1, hostLogin: accountId, name: accountId }) as never;
const gitea = host('work', 'gitea');
const github = host('home', 'github');

describe('GitHubService.initialize', () => {
  let request: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    request = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    jest.mocked(AuthService.getToken).mockResolvedValue('active-token');
    jest.mocked(AccountStorage.getHostToken).mockResolvedValue('github-token');
  });

  it('never sends the token of another provider to GitHub', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(gitea);
    jest.mocked(AccountStorage.listHostConnections).mockResolvedValue([gitea]);

    await GitHubService.initialize();

    expect(GitHubService.isAuthenticated()).toBe(false);
    expect(setAuthToken).not.toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();
  });

  it('uses the GitHub host\'s own token when another provider is active', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(gitea);
    jest.mocked(AccountStorage.listHostConnections).mockResolvedValue([gitea, github]);

    await GitHubService.initialize();

    expect(setAuthToken).toHaveBeenCalledWith('github-token');
  });

  it('uses the active GitHub host', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(github);
    jest.mocked(AccountStorage.listHostConnections).mockResolvedValue([gitea, github]);

    await GitHubService.initialize();

    expect(setAuthToken).toHaveBeenCalledWith('github-token');
    expect(GitHubService.getUser()?.login).toBe('home');
  });
});

describe('GitHubService.syncSession', () => {
  const work = host('work', 'github');

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(AccountStorage.getHostToken).mockImplementation(async (id) => `token of ${id}`);
    jest.mocked(AccountStorage.listHostConnections).mockResolvedValue([github, gitea, work]);
  });

  it('follows the active account', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(github);
    await GitHubService.syncSession();
    expect(GitHubService.getUser()?.login).toBe('home');

    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(work);
    await GitHubService.syncSession();

    expect(GitHubService.getUser()?.login).toBe('work');
    expect(setAuthToken).toHaveBeenLastCalledWith('token of work:github');
  });

  it("prefers the active account's own GitHub host when another provider is active", async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(gitea);

    await GitHubService.syncSession();

    await expect(GitHubService.getSessionToken()).resolves.toBe('token of work:github');
  });

  it('signs out once no GitHub host is left', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(gitea);
    jest.mocked(AccountStorage.listHostConnections).mockResolvedValue([gitea]);

    await GitHubService.syncSession();

    expect(GitHubService.isAuthenticated()).toBe(false);
    expect(GitHubService.getUser()).toBeNull();
    await expect(GitHubService.getSessionToken()).resolves.toBeNull();
  });
});
