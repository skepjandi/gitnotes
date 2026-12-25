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
  },
}));
jest.mock('@/services/http', () => ({ __esModule: true, default: {}, setAuthToken: jest.fn(), clearAuthToken: jest.fn() }));

const gitea = { id: 'gitea-host', provider: 'gitea' } as never;
const github = { id: 'github-host', provider: 'github' } as never;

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

  it('uses the active token when GitHub is active', async () => {
    jest.mocked(AccountStorage.getActiveHostConnection).mockResolvedValue(github);

    await GitHubService.initialize();

    expect(setAuthToken).toHaveBeenCalledWith('active-token');
  });
});
