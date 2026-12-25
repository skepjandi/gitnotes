import * as FileSystem from 'expo-file-system/legacy';
import { renderHook, waitFor } from '@testing-library/react-native';

import { useRepoFile } from '@/hooks/useRepoFile';
import { StorageService } from '@/services/StorageService';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  getInfoAsync: jest.fn(),
  downloadAsync: jest.fn(),
  deleteAsync: jest.fn(async () => undefined),
}));
jest.mock('@/services/git/GitFsService', () => ({
  GitFsService: { workingTreeUri: ({ repoPath }: { repoPath: string }) => `file:///clones/${repoPath}` },
}));
jest.mock('@/services/GitHubService', () => ({ GitHubService: { getSessionToken: jest.fn(async () => 'gh-token') } }));
jest.mock('@/services/StorageService', () => ({ StorageService: { getSavedRepositories: jest.fn() } }));

const file = { owner: 'me', repo: 'notes', branch: 'main', path: 'media/C# doc.pdf' };

describe('useRepoFile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(FileSystem.getInfoAsync).mockResolvedValue({ exists: false } as never);
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([]);
  });

  it('opens the file from the clone without a request', async () => {
    jest.mocked(FileSystem.getInfoAsync).mockResolvedValue({ exists: true } as never);

    const { result } = renderHook(() => useRepoFile(file));

    await waitFor(() => expect(result.current.uri).toBe('file:///clones/me/notes/media/C%23%20doc.pdf'));
    expect(FileSystem.downloadAsync).not.toHaveBeenCalled();
  });

  it('never asks GitHub for a file of another host', async () => {
    jest.mocked(StorageService.getSavedRepositories).mockResolvedValue([{ path: 'me/notes', provider: 'gitea' }] as never);

    const { result } = renderHook(() => useRepoFile(file));

    await waitFor(() => expect(result.current.error).toMatch(/Pull the repository/));
    expect(FileSystem.downloadAsync).not.toHaveBeenCalled();
  });

  it('downloads a GitHub file that is not in the clone, and deletes it on close', async () => {
    jest.mocked(FileSystem.downloadAsync).mockResolvedValue({ status: 200, uri: 'file:///cache/doc.pdf' } as never);

    const { result, unmount } = renderHook(() => useRepoFile(file));

    await waitFor(() => expect(result.current.uri).toBe('file:///cache/doc.pdf'));
    expect(FileSystem.downloadAsync).toHaveBeenCalledWith(
      'https://api.github.com/repos/me/notes/contents/media/C%23%20doc.pdf?ref=main',
      expect.any(String),
      { headers: expect.objectContaining({ Authorization: 'Bearer gh-token' }) },
    );

    unmount();
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith('file:///cache/doc.pdf', { idempotent: true });
  });

  it('reports a failed download', async () => {
    jest.mocked(FileSystem.downloadAsync).mockResolvedValue({ status: 404, uri: 'file:///cache/doc.pdf' } as never);

    const { result } = renderHook(() => useRepoFile(file));

    await waitFor(() => expect(result.current).toEqual({ uri: null, error: 'Download failed (HTTP 404)' }));
  });
});
