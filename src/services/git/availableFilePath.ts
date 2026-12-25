import { CloneSyncService } from '../cloneSyncServiceImpl';

/**
 * Returns `desiredPath`, or the first free numbered variant of it, so a new or
 * renamed file never replaces a different one. Saves are working-tree-first and
 * every committed file is also on disk, so the working-tree folder is the only
 * source of truth; no git ref is resolved, which keeps empty repos and unborn
 * or stale branches from blocking the save. Names are compared ignoring case
 * because a clone may live on a case-insensitive file system.
 *
 * An unreadable folder rejects: the caller must not write on a guess.
 */
export async function findAvailableFilePath(repoPath: string, desiredPath: string): Promise<string> {
  const lastSlash = desiredPath.lastIndexOf('/');
  const folder = lastSlash === -1 ? '' : desiredPath.slice(0, lastSlash);
  const taken = new Set(
    (await CloneSyncService.listFolderFiles(repoPath, folder)).map((path) => path.toLowerCase()),
  );

  const extensionStart = desiredPath.lastIndexOf('.');
  const stem = desiredPath.slice(0, extensionStart);
  const extension = desiredPath.slice(extensionStart);
  const separator = stem.slice(lastSlash + 1) === 'untitled' ? '' : '-';

  let candidate = desiredPath;
  for (let counter = 1; taken.has(candidate.toLowerCase()); counter += 1) {
    candidate = `${stem}${separator}${counter}${extension}`;
  }
  return candidate;
}
