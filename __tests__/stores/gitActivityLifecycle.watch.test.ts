import { watchOperationActivity } from '@/stores/gitActivityLifecycle';
import { githubActivity, useGitHubActivityStore } from '@/stores/githubActivityStore';
import { gitOperationRegistry } from '@/stores/gitOperationStore';

const inflight = () => useGitHubActivityStore.getState().inflight;

describe('watchOperationActivity', () => {
  afterEach(() => githubActivity.reset());

  it('stops counting an operation when it is stopped before the operation ends', () => {
    const stopFirst = watchOperationActivity();
    const opId = gitOperationRegistry.begin({ kind: 'pull', repo: 'me/notes', entityIds: [], status: 'running' });
    expect(inflight()).toBe(1);
    stopFirst();
    expect(inflight()).toBe(0);

    const stopSecond = watchOperationActivity();
    expect(inflight()).toBe(1);
    gitOperationRegistry.succeed(opId);
    expect(inflight()).toBe(0);
    stopSecond();
    expect(inflight()).toBe(0);
  });
});
