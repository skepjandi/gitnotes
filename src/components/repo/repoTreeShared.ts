import { Ionicons } from '@expo/vector-icons';
import { GitHubService } from '../../services/GitHubService';
import { AuthService } from '../../services/AuthService';
import { LocalGitWriter } from '../../services/git/LocalGitWriter';
import { getGitHostService } from '../../services/git/gitHostFactory';
import { GitFsService } from '../../services/git/GitFsService';
import type { RepoProvider } from '../../services/git/GitHost';

export interface TreeNode {
  name: string;
  path: string;
  type: 'file' | 'dir';
  sha?: string;
  size?: number;
}

export interface TreeItemProps {
  node: TreeNode;
  owner: string;
  repo: string;
  branch?: string;
  provider?: RepoProvider;
  level: number;
  onFilePress?: (node: TreeNode) => void;
  onRefresh?: () => void;
  onChildDeleted?: (path: string) => void;
}

export type IoniconName = keyof typeof Ionicons.glyphMap;

const FILE_ICON_MAP: Record<string, IoniconName> = {
  md: 'document-text',
  markdown: 'document-text',
  norg: 'document-text',
  org: 'document-text',
  pdf: 'document-text',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  svg: 'image',
  webp: 'image',
  ts: 'code-slash',
  tsx: 'code-slash',
  js: 'code-slash',
  jsx: 'code-slash',
  json: 'settings',
  yaml: 'settings',
  yml: 'settings',
  toml: 'settings',
};

export function getFileIcon(name: string): IoniconName {
  const ext = name.toLowerCase().split('.').pop() || '';
  return FILE_ICON_MAP[ext] || 'document';
}

/**
 * Direct children of `dirPath` in the clone's checked-out tree. SSH remotes
 * have no hosting API to list contents through, so the local clone is the
 * only source.
 */
async function listLocalChildren(
  owner: string,
  repo: string,
  dirPath: string,
): Promise<Array<{ name: string; path: string; type: 'file' | 'dir'; sha?: string; size?: number }>> {
  const prefix = dirPath ? `${dirPath.replace(/\/+$/, '')}/` : '';
  const entries = await GitFsService.listTree({ repoPath: `${owner}/${repo}`, ref: 'HEAD' });
  return entries
    .filter((entry) => entry.path.startsWith(prefix) && !entry.path.slice(prefix.length).includes('/'))
    .map((entry) => ({
      name: entry.path.slice(prefix.length),
      path: entry.path,
      type: entry.type === 'tree' ? ('dir' as const) : ('file' as const),
      sha: entry.sha,
      size: entry.size,
    }));
}

export async function fetchChildren(
  owner: string,
  repo: string,
  path: string,
  branch?: string,
  provider?: RepoProvider,
): Promise<TreeNode[]> {
  const items =
    provider === 'ssh'
      ? await listLocalChildren(owner, repo, path)
      : await getGitHostService(provider).listContents(owner, repo, path, branch);
  return items
    .filter((item) => item.type === 'dir' || item.type === 'file')
    .map((item) => ({
      name: item.name,
      path: item.path,
      type: item.type as 'file' | 'dir',
      sha: item.sha,
      size: item.size,
    }))
    .sort((a: TreeNode, b: TreeNode) => {
      if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value >= 10 ? 0 : 1)} ${units[unit]}`;
}

export interface DirectoryDeleteFailure {
  path: string;
  error: string;
}

export interface DirectoryDeleteResult {
  deleted: string[];
  failed: DirectoryDeleteFailure[];
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Recursively collects every leaf file path under `dirPath`. Used by the
 * folder delete to delete each file via the clone.
 */
export async function collectLeafFilePaths(
  owner: string,
  repo: string,
  branch: string | undefined,
  dirPath: string,
): Promise<string[]> {
  const items = await fetchChildren(owner, repo, dirPath, branch);
  const paths: string[] = [];
  for (const item of items) {
    if (item.type === 'dir') {
      paths.push(...(await collectLeafFilePaths(owner, repo, branch, item.path)));
    } else {
      paths.push(item.path);
    }
  }
  return paths;
}

async function resolveCloneAuthor(): Promise<{ name: string; email: string }> {
  const host = getGitHostService('github');
  const user = await host.getAuthenticatedUser();
  const name = user?.login || 'gitnotes';
  const email = user?.email || `${name}@users.noreply.gitnotes`;
  return { name, email };
}

/**
 * Clone-mode folder delete: one local `deleteAndCommit(push:false)` per
 * leaf file. Pushes are owned by the stage/push engine, so nothing is
 * flushed here.
 */
async function deleteDirectoryClone(
  owner: string,
  repo: string,
  branch: string | undefined,
  paths: string[],
): Promise<DirectoryDeleteResult> {
  const targetBranch = branch || 'main';
  const repoPath = `${owner}/${repo}`;
  const author = await resolveCloneAuthor();
  const token = (await AuthService.getToken()) ?? undefined;

  const deleted: string[] = [];
  const failed: DirectoryDeleteFailure[] = [];
  for (const path of paths) {
    const result = await LocalGitWriter.deleteAndCommit({
      repoPath,
      branch: targetBranch,
      filePath: path,
      message: `Delete: ${path}`,
      author,
      token,
      push: false,
    });
    if (result.success) {
      deleted.push(path);
    } else {
      failed.push({ path, error: result.error ?? 'Delete failed' });
    }
  }

  return { deleted, failed };
}

/**
 * Folder delete: commits a delete for each leaf file via the local clone.
 * Pushes are owned by the stage/push engine.
 */
export async function deleteDirectoryModeAware(
  owner: string,
  repo: string,
  branch: string | undefined,
  dirPath: string,
): Promise<DirectoryDeleteResult> {
  const paths = await collectLeafFilePaths(owner, repo, branch, dirPath);
  if (paths.length === 0) return { deleted: [], failed: [] };

  return deleteDirectoryClone(owner, repo, branch, paths);
}

export async function moveDirectory(
  owner: string,
  repo: string,
  branch: string | undefined,
  oldDirPath: string,
  newDirPath: string,
): Promise<void> {
  const failedPaths: string[] = [];
  await moveDirectoryItems(owner, repo, branch, oldDirPath, newDirPath, failedPaths);
  if (failedPaths.length > 0) {
    throw new Error(`Failed to move ${failedPaths.length} item(s): ${failedPaths.join(', ')}`);
  }
}

async function moveDirectoryItems(
  owner: string,
  repo: string,
  branch: string | undefined,
  oldDirPath: string,
  newDirPath: string,
  failedPaths: string[],
): Promise<void> {
  const targetBranch = branch || 'main';
  const items = await fetchChildren(owner, repo, oldDirPath, branch);

  for (const item of items) {
    const relativePath = item.path.substring(oldDirPath.length + 1);
    const newPath = `${newDirPath}/${relativePath}`;

    if (item.type === 'dir') {
      await moveDirectoryItems(owner, repo, branch, item.path, newPath, failedPaths);
      continue;
    }

    const content = await GitHubService.getFileContent(owner, repo, item.path, branch);
    if (content === null) {
      failedPaths.push(item.path);
      continue;
    }
    const shaResult = await GitHubService.getFileSha(owner, repo, item.path, branch);
    if (shaResult.kind === 'error') {
      failedPaths.push(item.path);
      continue;
    }
    const sha = shaResult.kind === 'found' ? shaResult.sha : '';
    const moved = await GitHubService.moveFile(
      owner,
      repo,
      item.path,
      newPath,
      content,
      `Move: ${item.path} → ${newPath}`,
      sha,
      targetBranch,
    );
    if (!moved) failedPaths.push(item.path);
  }

  const oldSha = await GitHubService.getFileSha(owner, repo, oldDirPath, branch);
  if (oldSha.kind === 'found') {
    const gitkeepPath = `${oldDirPath}/.gitkeep`;
    const gitkeepSha = await GitHubService.getFileSha(owner, repo, gitkeepPath, branch);
    if (gitkeepSha.kind === 'found') {
      try {
        await GitHubService.deleteFile(owner, repo, gitkeepPath, `Clean up: ${gitkeepPath}`, gitkeepSha.sha, targetBranch);
      } catch (cleanupError) {
        console.warn('[repoTreeShared] gitkeep cleanup failed:', cleanupError);
      }
    }
  }
}

export async function deleteDirectory(
  owner: string,
  repo: string,
  branch: string | undefined,
  dirPath: string,
): Promise<DirectoryDeleteResult> {
  const targetBranch = branch || 'main';
  const items = await fetchChildren(owner, repo, dirPath, branch);
  const deleted: string[] = [];
  const failed: DirectoryDeleteFailure[] = [];

  for (const item of items) {
    if (item.type === 'dir') {
      const nested = await deleteDirectory(owner, repo, branch, item.path);
      deleted.push(...nested.deleted);
      failed.push(...nested.failed);
      continue;
    }

    const shaResult = await GitHubService.getFileSha(owner, repo, item.path, branch);
    if (shaResult.kind === 'error') {
      failed.push({ path: item.path, error: shaResult.message });
      continue;
    }
    if (shaResult.kind === 'not-found') {
      deleted.push(item.path);
      continue;
    }
    try {
      await GitHubService.deleteFile(owner, repo, item.path, `Delete: ${item.path}`, shaResult.sha, targetBranch);
      deleted.push(item.path);
    } catch (deleteError) {
      failed.push({ path: item.path, error: errorMessage(deleteError) });
    }
  }

  return { deleted, failed };
}
