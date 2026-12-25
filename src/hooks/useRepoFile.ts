import { useEffect, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';

import { GitFsService } from '../services/git/GitFsService';
import { GitHubService } from '../services/GitHubService';
import { StorageService } from '../services/StorageService';
import { joinFileUri } from '../utils/fileUri';

interface RepoFileLocator {
  owner: string;
  repo: string;
  branch?: string;
  path: string;
}

interface RepoFile {
  /** Local URI of the file, once it is available. */
  uri: string | null;
  error: string | null;
}

const LOADING: RepoFile = { uri: null, error: null };

const discard = (uri: string) => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);

async function downloadFromGitHub({ owner, repo, branch, path }: RepoFileLocator): Promise<string> {
  const name = (path.split('/').pop() ?? path).replace(/[^a-zA-Z0-9._-]/g, '_');
  const token = await GitHubService.getSessionToken();
  const result = await FileSystem.downloadAsync(
    joinFileUri(`https://api.github.com/repos/${owner}/${repo}/contents`, path) +
      `?ref=${encodeURIComponent(branch || 'main')}`,
    `${FileSystem.cacheDirectory}${Date.now()}-${name}`,
    { headers: { Accept: 'application/vnd.github.raw', ...(token ? { Authorization: `Bearer ${token}` } : {}) } },
  );
  if (result.status === 200) return result.uri;
  await discard(result.uri);
  throw new Error(`Download failed (HTTP ${result.status})`);
}

/**
 * A repository file as a local URI. Every host and offline use is served by the
 * clone; a GitHub repository that has no such file on disk falls back to a
 * download, which is deleted when the viewer closes.
 */
export function useRepoFile({ owner, repo, branch, path }: RepoFileLocator): RepoFile {
  const [file, setFile] = useState<RepoFile>(LOADING);

  useEffect(() => {
    let closed = false;
    let download: string | null = null;
    setFile(LOADING);

    (async () => {
      const repoPath = `${owner}/${repo}`;
      const clonedUri = joinFileUri(GitFsService.workingTreeUri({ repoPath }), path);
      if ((await FileSystem.getInfoAsync(clonedUri)).exists) {
        if (!closed) setFile({ uri: clonedUri, error: null });
        return;
      }
      const saved = (await StorageService.getSavedRepositories()).find((entry) => entry.path === repoPath);
      if ((saved?.provider ?? 'github') !== 'github') {
        throw new Error('This file is not on this device yet. Pull the repository and try again.');
      }
      download = await downloadFromGitHub({ owner, repo, branch, path });
      if (closed) void discard(download);
      else setFile({ uri: download, error: null });
    })().catch((error: unknown) => {
      if (!closed) setFile({ uri: null, error: error instanceof Error ? error.message : 'Unknown error' });
    });

    return () => {
      closed = true;
      if (download) void discard(download);
    };
  }, [owner, repo, branch, path]);

  return file;
}
