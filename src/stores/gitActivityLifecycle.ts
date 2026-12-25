import { githubActivity } from './githubActivityStore';
import { pendingRunningCount, useGitOperationStore } from './gitOperationStore';

export type OperationActivityAction = 'begin' | 'end' | 'none';

export interface OperationActivityTransition {
  active: boolean;
  action: OperationActivityAction;
}

export function operationActivityTransition(
  wasActive: boolean,
  runningCount: number,
): OperationActivityTransition {
  const active = runningCount > 0;
  if (active === wasActive) return { active, action: 'none' };
  return { active, action: active ? 'begin' : 'end' };
}

/** Shows "Syncing" while git operations run, until the returned function is called. */
export function watchOperationActivity(): () => void {
  let active = false;
  const update = ({ ops }: { ops: Parameters<typeof pendingRunningCount>[0] }) => {
    const transition = operationActivityTransition(active, pendingRunningCount(ops));
    active = transition.active;
    if (transition.action === 'begin') githubActivity.begin('Syncing…');
    if (transition.action === 'end') githubActivity.end();
  };
  update(useGitOperationStore.getState());
  const unsubscribe = useGitOperationStore.subscribe(update);
  return () => {
    unsubscribe();
    // Android can drop the screen mid-sync and keep the process, and this count, alive.
    if (active) githubActivity.end();
  };
}
