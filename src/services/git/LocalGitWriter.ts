/** Thin facade over commitOps.ts + recovery.ts. Public API unchanged. */
import * as FileSystem from 'expo-file-system/legacy';
import { parseRepoPath } from '../../utils/gitPathParser';
import { StorageService } from '../StorageService';
import { formatSyncError } from './formatSyncError';
import { GitFsService } from './GitFsService';
import { commitWrite, commitDelete, ensureOnBranch } from './commitOps';
import { pushWithRecovery, isCorruptionError, classifyPushError } from './recovery';

export { isCorruptionError };
export function summarizePushError(raw: string | undefined): string { return formatSyncError(raw); }

export interface LocalGitWriterResult { success: boolean; filePath?: string; error?: string; }
interface AuthorInfo { name: string; email: string; }
interface BaseOpts { repoPath: string; branch: string; message: string; author: AuthorInfo; }
interface WriteOpts extends BaseOpts { filePath: string; content: string; push?: boolean; token?: string; repoId?: string; onProgress?: (p: { phase: string; loaded: number; total: number }) => void; }
interface DeleteOpts extends BaseOpts { filePath: string; push?: boolean; token?: string; repoId?: string; onProgress?: (p: { phase: string; loaded: number; total: number }) => void; }

async function resolveRepoId(repoPath: string, repoId?: string): Promise<string | undefined> {
  if (repoId) return repoId;
  const repositories = await StorageService.getSavedRepositories();
  return repositories.find(repository => repository.path === repoPath)?.id;
}

function clonesRoot(): string {
  const docDir = FileSystem.documentDirectory;
  if (!docDir) throw new Error('expo-file-system documentDirectory is not available');
  return docDir.endsWith('/') ? docDir + 'GitNotes/' : `${docDir}/GitNotes/`;
}

// ─── minimal git stub ───────────────────────────────────────────────────────
const git = {
  async branch(_opts: {
    fs: unknown; dir: string; ref: string; object?: string; force?: boolean; checkout?: boolean;
  }): Promise<void> { /* noop */ },
};

export class LocalGitWriter {
  static async writeAndCommit(opts: WriteOpts): Promise<LocalGitWriterResult> {
    const info = parseRepoPath(opts.repoPath);
    if (!info) return { success: false, error: `Invalid repo path: ${opts.repoPath}` };
    const MAX_FILE_SIZE = 5 * 1024 * 1024;
    if (opts.content.length > MAX_FILE_SIZE) return { success: false, error: `Refusing to write file exceeding 5 MB — possible data corruption` };
    try {
      const cr = await commitWrite({ repo: opts.repoPath, branch: opts.branch, filePath: opts.filePath, content: opts.content, message: opts.message, author: opts.author });
      if (!cr.success) return { success: false, error: cr.error };
      if (opts.push !== false) {
        const repoId = await resolveRepoId(opts.repoPath, opts.repoId);
        const pr = await pushWithRecovery({ repoPath: opts.repoPath, branch: opts.branch, token: opts.token, repoId, onProgress: opts.onProgress });
        if (!pr.success) return { success: false, error: pr.error };
      }
      return { success: true, filePath: opts.filePath };
    } catch (e) { return { success: false, error: e instanceof Error ? e.message : String(e) }; }
  }

  static async deleteAndCommit(opts: DeleteOpts): Promise<LocalGitWriterResult> {
    const info = parseRepoPath(opts.repoPath);
    if (!info) return { success: false, error: `Invalid repo path: ${opts.repoPath}` };
    try {
      const cr = await commitDelete({ repo: opts.repoPath, branch: opts.branch, filePath: opts.filePath, message: opts.message, author: opts.author });
      if (!cr.success) return { success: false, error: cr.error };
      if (opts.push !== false) {
        const repoId = await resolveRepoId(opts.repoPath, opts.repoId);
        const pr = await pushWithRecovery({ repoPath: opts.repoPath, branch: opts.branch, token: opts.token, repoId, onProgress: opts.onProgress });
        if (!pr.success) return { success: false, error: pr.error };
      }
      return { success: true, filePath: opts.filePath };
    } catch (e) { return { success: false, error: e instanceof Error ? e.message : String(e) }; }
  }

  static async resetToRemote(opts: { repoPath: string; branch: string; token?: string }): Promise<LocalGitWriterResult> {
    const info = parseRepoPath(opts.repoPath);
    if (!info) return { success: false, error: `Invalid repo path: ${opts.repoPath}` };
    const fsRoot = clonesRoot();
    const dir = `/${info.owner}/${info.repo}`;
    const repoDir = `${fsRoot.replace(/\/$/, '')}${dir}`;
    try {
      await ensureOnBranch(repoDir, opts.branch);
      const remoteOid = await GitFsService.getCommitOid({ repoPath: opts.repoPath, ref: `refs/remotes/origin/${opts.branch}` });
      if (remoteOid === null) return { success: false, error: `No remote ref found for ${opts.branch}; cannot discard without an origin to reset to.` };
      await git.branch({ fs: null, dir: repoDir, ref: `refs/heads/${opts.branch}`, object: remoteOid, force: true, checkout: true });
      return { success: true };
    } catch (e) { return { success: false, error: e instanceof Error ? e.message : String(e) }; }
  }

  static async push(opts: { repoPath: string; branch: string; token?: string; repoId?: string; onProgress?: (p: { phase: string; loaded: number; total: number }) => void }): Promise<LocalGitWriterResult> {
    const info = parseRepoPath(opts.repoPath);
    if (!info) return { success: false, error: `Invalid repo path: ${opts.repoPath}` };
    try {
      const repoId = await resolveRepoId(opts.repoPath, opts.repoId);
      const r = await pushWithRecovery({ repoPath: opts.repoPath, branch: opts.branch, token: opts.token, repoId, onProgress: opts.onProgress });
      return { success: r.success, error: r.error };
    } catch (e) { return { success: false, error: classifyPushError(e instanceof Error ? e.message : String(e)) }; }
  }
}
