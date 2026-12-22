import { create } from 'zustand';
import { GitRepository, GitService } from '../services/GitService';
import { StorageService } from '../services/StorageService';
import { TemplateRepoPreferenceService } from '../services/TemplateRepoPreferenceService';
import { LastUsedRepoService } from '../services/LastUsedRepoService';
import { GitFsService } from '../services/git/GitFsService';
import { AccountStorage } from '../services/AccountStorage';
import { resolveGitHubRepoToken } from '../services/git/NativeCredentialBridge';
import { useAIStore } from './aiStore';
import { useNoteStore } from './noteStore';
import { useCanvasStore } from './canvasStore';
import { useTodoStore } from './todoStore';
import { GIT_HOST_LABELS, type GitHostProvider, type RepoProvider } from '../services/git/GitHost';
import { getActiveGitHost } from '../services/git/activeHost';
import {
  checkGitHubRepoAccess,
  RepoAccessPreflightError,
} from '../services/git/repoAccessPreflight';
import { reposAffectedByRemovedHosts, type RemovedHostRef } from '../services/git/repoRemovalCascade';
import { initializeForRepo, removeForRepo } from '../services/git/activeBranchStore';
import { ReferralService } from '../services/ReferralService';
import { RewardEntitlementService } from '../services/RewardEntitlementService';
import { importSshKey, setCredential } from '../services/git/engine/GitEngine';
import {
  parseSshUrl,
  repoPathForSshUrl,
  sshServerKey,
  sshServerKeyOf,
  SshHostKeyError,
} from '../services/git/sshRemote';
import { withConnectionHint } from '../services/git/connectionHint';
import {
  DEV_BUNDLE_LOAD_RETRY_MESSAGE,
  isDevBundleLoadError,
} from '../services/git/devBundleError';

interface RepoState {
  repositories: GitRepository[];
  isLoading: boolean;
}

export type AddRepositoryOptions = {
  readonly allowUnverifiedWrite?: boolean;
};

export type AddSshRepositoryInput = {
  /** `ssh://[user@]host[:port]/path` or scp-style `[user@]host:path`. */
  readonly remoteUrl: string;
  /** PEM or OpenSSH private key text. */
  readonly privateKey: string;
  readonly passphrase?: string | null;
  readonly name?: string;
};

interface RepoActions {
  loadRepos: () => Promise<void>;
  addRepository: (
    path: string,
    nameOrOptions?: string | AddRepositoryOptions,
    provider?: GitHostProvider,
    options?: AddRepositoryOptions,
    hostId?: string,
  ) => Promise<GitRepository>;
  addSshRepository: (input: AddSshRepositoryInput) => Promise<GitRepository>;
  removeRepository: (path: string, provider?: RepoProvider) => Promise<void>;
  setCrdtMergeEnabled: (repoId: string, enabled: boolean) => Promise<void>;
  removeRepositoriesForHosts: (
    removedHosts: RemovedHostRef[],
    providerAccountCount: ReadonlyMap<GitHostProvider, number>,
  ) => Promise<number>;
  refreshRepos: () => Promise<void>;
}

async function checkRepoAccess(path: string, token: string) {
  try {
    return await checkGitHubRepoAccess(path, token);
  } catch (error: unknown) {
    if (isDevBundleLoadError(error)) {
      throw new Error(DEV_BUNDLE_LOAD_RETRY_MESSAGE);
    }
    throw error;
  }
}

export const useRepoStore = create<RepoState & RepoActions>()((set, get) => ({
  repositories: [],
  isLoading: true,

  loadRepos: async () => {
    try {
      set({ isLoading: true });
      const repos = await StorageService.getSavedRepositories();
      set({ repositories: repos, isLoading: false });
    } catch (error) {
      console.error('[RepoStore] Failed to load repositories:', error);
      set({ isLoading: false });
    }
  },

  addRepository: async (path, nameOrOptions, provider, options, hostId) => {
    const name = typeof nameOrOptions === 'string' ? nameOrOptions : undefined;
    const resolvedOptions = typeof nameOrOptions === 'object' ? nameOrOptions : options;
    const activeHost = await getActiveGitHost();
    const resolvedProvider = provider ?? activeHost?.provider ?? 'github';

    let hostToken: string | null = null;
    let hostInstanceBaseUrl: string | null = null;
    let hostLogin: string | null = null;

    if (hostId) {
      const hostConnection = await AccountStorage.getHostConnection(hostId);
      if (!hostConnection) {
        throw new Error(
          `No connected ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'} account. Add a ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'} connection first.`,
        );
      }
      hostToken = await AccountStorage.getHostToken(hostId);
      hostInstanceBaseUrl = hostConnection.instanceBaseUrl;
      hostLogin = hostConnection.hostLogin;
      // Use the host's actual provider for the preflight decision — not the
      // passed-in resolvedProvider.  This prevents a Forgejo hostId from ever
      // triggering GitHub preflight even when GitHub is the active host.
      if (hostConnection.provider === 'github') {
        hostToken = (await resolveGitHubRepoToken({
          repoId: path,
          hostId,
          repoFullName: path,
        })).token;
        const access = await checkRepoAccess(path, hostToken);
        switch (access.kind) {
          case 'ok':
            break;
          case 'write_unverified':
            if (!resolvedOptions?.allowUnverifiedWrite) {
              throw new RepoAccessPreflightError(access, true);
            }
            break;
          case 'no_access':
            throw new RepoAccessPreflightError(access);
          case 'transient':
            throw new RepoAccessPreflightError(access, true);
          default: {
            const exhaustiveCheck: never = access;
            return exhaustiveCheck;
          }
        }
      }
      if (!hostToken) {
        throw new Error(
          `No auth token for ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'}. Re-connect your ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'} account.`,
        );
      }
    } else if (activeHost) {
      hostToken = activeHost.token;
      hostInstanceBaseUrl = activeHost.instanceBaseUrl;
      const activeHostConnection = await AccountStorage.getHostConnection(activeHost.hostId);
      hostLogin = activeHostConnection?.hostLogin ?? null;
      if (resolvedProvider === 'github') {
        const access = await checkRepoAccess(path, activeHost.token);
        switch (access.kind) {
          case 'ok':
            break;
          case 'write_unverified':
            if (!resolvedOptions?.allowUnverifiedWrite) {
              throw new RepoAccessPreflightError(access, true);
            }
            break;
          case 'no_access':
            throw new RepoAccessPreflightError(access);
          case 'transient':
            throw new RepoAccessPreflightError(access, true);
          default: {
            const exhaustiveCheck: never = access;
            return exhaustiveCheck;
          }
        }
      }
    } else {
      throw new Error(
        `No connected ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'} account. Add a ${GIT_HOST_LABELS[resolvedProvider] ?? 'host'} connection first.`,
      );
    }

    const isFirstRepo = (await StorageService.getSavedRepositories()).length === 0;

    // Persist 'pending' BEFORE GitService.addRepository (which pre-persists the repo row).
    // If clone fails, status stays 'pending' so retry remains eligible.
    if (isFirstRepo) {
      await ReferralService.setFirstRepoPending();
    }

    const repo = await GitService.addRepository(path, name, resolvedProvider, hostId ?? activeHost?.hostId);

    try {
      await setCredential(repo.id, {
        kind: 'token',
        username: resolvedProvider === 'github' ? 'x-access-token' : hostLogin ?? 'git',
        token: hostToken,
      });
      await GitFsService.cloneExclusive({
        repoPath: repo.path,
        branch: repo.branch ?? 'main',
        token: hostToken,
        repoId: repo?.id,
        provider: repo.provider,
        instanceBaseUrl: hostInstanceBaseUrl,
      });
    } catch (err: unknown) {
      if (isDevBundleLoadError(err)) {
        throw new Error(DEV_BUNDLE_LOAD_RETRY_MESSAGE);
      }
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Clone failed: ${msg}`);
    }

    await initializeForRepo(repo);

    // onFirstRepoCloneSuccess guards on status === 'pending', so it fires for:
    //   - first-try success
    //   - retry-after-failure success (status stays pending on clone failure)
    // It is idempotent — only the first successful connection triggers completion.
    await ReferralService.onFirstRepoCloneSuccess();
    RewardEntitlementService.resetMemory();

    const updated = await StorageService.getSavedRepositories();
    set({ repositories: updated });
    return repo;
  },

  addSshRepository: async ({ remoteUrl, privateKey, passphrase, name }) => {
    const url = remoteUrl.trim();
    const parsed = parseSshUrl(url);
    const path = repoPathForSshUrl(url);
    if (!parsed || !path) {
      throw new Error('Enter an SSH URL such as git@host:owner/repo.git or ssh://git@host:2222/owner/repo.git');
    }
    const existing = await StorageService.getSavedRepositories();
    if (existing.some((repo) => repo.path === path)) {
      throw new Error('This repository has already been added.');
    }

    const imported = await importSshKey(privateKey, passphrase ?? null);
    const serverKey = sshServerKey(parsed);
    const previousServerKey = await AccountStorage.getServerSshKey(serverKey);
    await AccountStorage.setServerSshKey(serverKey, {
      privateKey: imported.privateKey,
      publicKey: imported.publicKey,
      passphrase: passphrase ? passphrase : null,
      username: parsed.user ?? 'git',
    });

    const isFirstRepo = existing.length === 0;
    if (isFirstRepo) {
      await ReferralService.setFirstRepoPending();
    }

    const repo: GitRepository = {
      id: `ssh:${Date.now()}`,
      name: name?.trim() || path.split('/')[1],
      path,
      full_name: path,
      provider: 'ssh',
      remoteUrl: url,
    };
    await StorageService.addRepository(repo);

    try {
      await GitFsService.cloneExclusive({ repoPath: path, branch: 'HEAD', repoId: repo.id, provider: 'ssh' });
    } catch (err: unknown) {
      await StorageService.removeRepository(path, 'ssh');
      await GitFsService.removeRepo({ repoPath: path }).catch(() => undefined);
      if (previousServerKey) {
        await AccountStorage.setServerSshKey(serverKey, previousServerKey);
      } else {
        await AccountStorage.deleteServerSshKey(serverKey);
      }
      if (err instanceof SshHostKeyError) throw err;
      if (isDevBundleLoadError(err)) {
        throw new Error(DEV_BUNDLE_LOAD_RETRY_MESSAGE);
      }
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Clone failed: ${withConnectionHint(msg, { ssh: true, sshPortConfigurable: false })}`);
    }

    const branch = (await GitFsService.getCurrentBranch({ repoPath: path })) ?? undefined;
    const withBranch: GitRepository = { ...repo, branch };
    const saved = await StorageService.getSavedRepositories();
    await StorageService.saveRepositories(saved.map((entry) => (entry.id === repo.id ? withBranch : entry)));

    await initializeForRepo(withBranch);
    await ReferralService.onFirstRepoCloneSuccess();
    RewardEntitlementService.resetMemory();

    set({ repositories: await StorageService.getSavedRepositories() });
    return withBranch;
  },

  removeRepository: async (path, provider = 'github') => {
    const repos = await StorageService.getSavedRepositories();
    const repo = repos.find((r) => r.path === path && (r.provider ?? 'github') === provider);
    if (repo) {
      await removeForRepo(repo.id);
    }
    await StorageService.removeRepository(path, provider);
    if (repo?.provider === 'ssh' && repo.remoteUrl) {
      const serverKey = sshServerKeyOf(repo.remoteUrl);
      const stillUsed = (await StorageService.getSavedRepositories()).some(
        (other) => other.provider === 'ssh' && other.remoteUrl && sshServerKeyOf(other.remoteUrl) === serverKey,
      );
      if (serverKey && !stillUsed) await AccountStorage.deleteServerSshKey(serverKey);
    }
    await StorageService.purgeRepoData(path);

    const template = await TemplateRepoPreferenceService.get();
    if (template?.repoPath === path) {
      await TemplateRepoPreferenceService.clear();
    }

    const lastUsed = await LastUsedRepoService.get();
    if (lastUsed === path) {
      await LastUsedRepoService.clear();
    }

    await GitFsService.removeRepo({ repoPath: path }).catch(() => undefined);

    const { chatRepoOwner, chatRepoName } = useAIStore.getState();
    if (chatRepoOwner && chatRepoName && `${chatRepoOwner}/${chatRepoName}` === path) {
      await useAIStore.getState().setChatRepo(null, null, 'main', null);
    }

    set((state) => ({
      repositories: state.repositories.filter(
        (r) => !(r.path === path && (r.provider ?? 'github') === provider),
      ),
    }));
    await Promise.all([
      useNoteStore.getState().refreshNotes(),
      useCanvasStore.getState().refreshCanvases(),
      useTodoStore.getState().refreshTodos(),
    ]);
  },

  removeRepositoriesForHosts: async (removedHosts, providerAccountCount) => {
    const targets = reposAffectedByRemovedHosts(get().repositories, removedHosts, providerAccountCount);
    for (const repo of targets) {
      await get().removeRepository(repo.path, repo.provider);
    }
    return targets.length;
  },

  setCrdtMergeEnabled: async (repoId, enabled) => {
    const saved = await StorageService.getSavedRepositories();
    const updated = saved.map((repo) =>
      repo.id === repoId ? { ...repo, crdtMergeEnabled: enabled } : repo,
    );
    await StorageService.saveRepositories(updated);
    set({ repositories: updated });
  },

  refreshRepos: async () => {
    await get().loadRepos();
  },
}));
