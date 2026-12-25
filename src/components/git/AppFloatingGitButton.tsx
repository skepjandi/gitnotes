import { useCallback, useEffect, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { showToast } from '@/components/ui/toast';
import { useRepoStore } from '@/stores/repoStore';
import { useAllReposStatus } from '@/hooks/useAllReposStatus';
import { useGitButtonActionStore } from '@/stores/gitButtonActionStore';
import { stageAllPending, commitAll, pushAll } from '@/services/git/multiRepoGitOps';
import { CommitService } from '@/services/git/CommitService';
import type { Author } from '@/services/git/engine/GitEngine';
import type { GitRepository } from '@/services/GitService';
import { emitGitContentRefresh, emitGitRefresh } from '@/hooks/useGitRefreshEvent';
import FloatingGitButton from './FloatingGitButton';
import type { ReleaseSegment } from './useFloatingGitButtonAffordances';
import type { RootStackParamList } from '@/navigation/types';
import { getFloatingGitNavigationTarget } from './floatingGitButtonNavigation';
import { telemetryService } from '@/services/TelemetryService';

const HINT_SEEN_KEY = '@gitnotes:gitbutton_hint_seen';

/**
 * App-level wrapper around `FloatingGitButton`. Owns:
 *   - the aggregated per-repo state from `useAllReposStatus`
 *   - the smart-navigate tap: queues a pending action (target repo +
 *     section) and jumps to ExploreTab. ExploreScreen reads the pending
 *     action on mount/update, applies repo + section, then clears it.
 *
 * Hold-to-release performs git stage/commit/push across all repos.
 * Disabled (grayed out) when nothing is pending anywhere.
 *
 * Hides itself on full-screen modals and the paywall/onboarding so it never
 * floats over content that needs the full viewport.
 */
export default function AppFloatingGitButton() {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const repos = useRepoStore((s) => s.repositories);
  const aggregatedState = useAllReposStatus();
  const setPending = useGitButtonActionStore((s) => s.setPending);
  const { t } = useTranslation();
  const hintFiredRef = useRef(false);

  const hasAnyAction =
    aggregatedState.totalUncommitted > 0 ||
    aggregatedState.totalStaged > 0 ||
    aggregatedState.totalAhead > 0 ||
    aggregatedState.anyConflicts;
  const isDisabled = !hasAnyAction;

  const isOperationActiveRef = useRef(false);

  const handleReleaseSegment = useCallback(
    async (segment: ReleaseSegment) => {
      if (isOperationActiveRef.current) return;
      isOperationActiveRef.current = true;

      try {
        if (repos.length === 0) {
          showToast({ action: 'error', title: t('gitMessages.noRepository'), description: t('gitMessages.addRepository') });
          return;
        }
        const stageResult = await stageAllPending(repos);
        if (segment === 'stage') {
          showToast({ action: 'success', title: t('gitMessages.staged', { count: stageResult.totalActed }) });
          void aggregatedState.refresh();
          emitGitRefresh();
          emitGitContentRefresh();
          return;
        }

        const authorResolver = async (repo: GitRepository): Promise<Author | null> => {
          const author = await CommitService.resolveAuthor(repo.id);
          return author.name.trim() && author.email.trim() ? author : null;
        };

        const message = await CommitService.generateCommitMessage(
          repos[0]?.id ?? '',
          stageResult.totalActed,
        );
        const commitResult = await commitAll(repos, message, authorResolver);
        if (!commitResult.ok) {
          const missingAuthor = commitResult.failures.find(
            (failure) => failure.error === 'Missing commit author',
          );
          if (missingAuthor) {
            setPending({ repoId: missingAuthor.repoId, section: 'staging' });
            navigation.navigate('MainTabs', { screen: 'ExploreTab' });
            showToast({
              action: 'error',
              title: t('gitMessages.missingAuthor'),
              description: t('gitMessages.missingAuthorBody', { repo: missingAuthor.repoName }),
            });
            return;
          }
          showToast({
            action: 'error',
            title: t('gitMessages.commitFailed'),
            description: commitResult.failures.map((failure) => failure.error ?? failure.repoName).join(', '),
          });
          return;
        }
        if (segment === 'commit') {
          showToast({ action: 'success', title: t('gitMessages.committed') });
          void aggregatedState.refresh();
          emitGitRefresh();
          emitGitContentRefresh();
          return;
        }

        // Only push repos that successfully committed
        const successfulRepos = repos.filter((repo) => {
          const outcome = commitResult.outcomes.find((o) => o.repoId === repo.id);
          return outcome?.ok === true;
        });
        const pushResult = successfulRepos.length > 0 ? await pushAll(successfulRepos) : { outcomes: [], totalActed: 0, failures: [], ok: true };
        for (const repo of successfulRepos) {
          if (pushResult.outcomes.find((outcome) => outcome.repoId === repo.id)?.ok) {
            telemetryService.trackGitHostAction(repo.provider ?? 'github');
          }
        }

        const conflicts = pushResult.failures.filter((failure) => failure.failureKind === 'rejected');
        const [failure] = pushResult.failures.filter((candidate) => candidate.failureKind !== 'rejected');
        if (failure) {
          const needsLogin = failure.failureKind === 'auth' || failure.failureKind === 'permission';
          showToast({
            action: 'error',
            title: needsLogin ? t('gitMessages.loginNeeded') : t('gitMessages.pushFailed'),
            description: needsLogin
              ? t('gitMessages.checkCredentials', { repo: failure.repoName })
              : pushResult.failures.map((entry) => (entry.error ? `${entry.repoName}: ${entry.error}` : entry.repoName)).join('\n'),
          });
        } else if (conflicts.length > 0) {
          showToast({ action: 'error', title: t('gitMessages.conflicts'), description: t('gitMessages.conflictsBody') });
        } else {
          showToast({ action: 'success', title: t('gitMessages.pushed') });
        }
        for (const repoId of new Set(conflicts.map((conflict) => conflict.repoId))) {
          navigation.navigate('ExploreConflict', { repoId });
        }
        void aggregatedState.refresh();
        emitGitRefresh();
        emitGitContentRefresh();
      } finally {
        isOperationActiveRef.current = false;
      }
    },
    [repos, t, aggregatedState, navigation, setPending],
  );

  /**
   * First-use discoverability hint. When the user first encounters the
   * button with something pending, show a long-duration toast that explains
   * the tap. Persists `seen` in AsyncStorage so it only fires once.
   */
  useEffect(() => {
    if (hintFiredRef.current || !hasAnyAction) return;
    hintFiredRef.current = true;
    let cancelled = false;
    void AsyncStorage.getItem(HINT_SEEN_KEY).then((seen) => {
      if (cancelled || seen === 'true') return;
      showToast({
        action: 'success',
        title: t('gitMessages.hint'),
        description: t('gitMessages.hintBody'),
        duration: 6000,
      });
      void AsyncStorage.setItem(HINT_SEEN_KEY, 'true').catch(() => undefined);
    });
    return () => {
      cancelled = true;
    };
  }, [hasAnyAction, t]);

  // All hooks must run before this conditional return — the route name
  // changes while the component stays mounted, and an early return before a
  // hook would change the hook count between renders.
  const onQuickTap = useCallback(() => {
    if (aggregatedState.anyConflicts) {
      const conflictRepoId = Array.from(aggregatedState.perRepo.entries()).find(
        ([, entry]) => entry.conflicts,
      )?.[0];
      if (!conflictRepoId) return;
      navigation.navigate('ExploreConflict', { repoId: conflictRepoId });
      return;
    }
    const target = getFloatingGitNavigationTarget(aggregatedState);
    const targetRepoId = target?.repoId ?? repos[0]?.id ?? null;
    const section = target?.section ?? null;
    if (!section || !targetRepoId) return;
    setPending({ repoId: targetRepoId, section });
    navigation.navigate('MainTabs', { screen: 'ExploreTab' });
  }, [aggregatedState, repos, setPending, navigation]);

  return (
    <FloatingGitButton
      aggregatedState={aggregatedState}
      onQuickTap={onQuickTap}
      onReleaseSegment={handleReleaseSegment}
      disabled={isDisabled}
    />
  );
}
