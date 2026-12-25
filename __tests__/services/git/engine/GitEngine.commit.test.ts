const mockCommit = jest.fn();
jest.mock('expo-modules-core', () => ({ requireNativeModule: jest.fn(() => ({ commit: (...args: unknown[]) => mockCommit(...args) })) }));
jest.mock('@/services/AuthService', () => ({ AuthService: {} }));
jest.mock('@/services/AccountStorage', () => ({ AccountStorage: {} }));
jest.mock('@/services/StorageService', () => ({ StorageService: {} }));
jest.mock('@/services/git/conflictResolution', () => ({ autoMergeCrdtConflicts: jest.fn() }));

import * as GitEngine from '@/services/git/engine/GitEngine';

const author = { name: 'Ana', email: 'ana@example.com' };
const busy = () => new Error('repository is busy: /var/mobile/Documents/GitNotes/me/notes/.git/gitnotes.lock');

describe('GitEngine.commit', () => {
  beforeEach(() => {
    mockCommit.mockReset();
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('waits for a short operation that holds the repository', async () => {
    mockCommit.mockRejectedValueOnce(busy()).mockRejectedValueOnce(busy()).mockResolvedValue({ id: 'abc' });

    const result = GitEngine.commit('file:///repo', 'Save', author);
    await jest.advanceTimersByTimeAsync(1000);

    await expect(result).resolves.toEqual({ id: 'abc' });
    expect(mockCommit).toHaveBeenCalledTimes(3);
  });

  it('gives up on a long one without showing a device path', async () => {
    mockCommit.mockImplementation(async () => Promise.reject(busy()));

    const result = expect(GitEngine.commit('file:///repo', 'Save', author)).rejects.toThrow(
      /^The repository is busy with another Git operation\. Try again when it has finished\.$/,
    );
    await jest.advanceTimersByTimeAsync(11_000);
    await result;
  });

  it('does not repeat a commit that failed for another reason', async () => {
    mockCommit.mockRejectedValue(new Error('nothing to commit'));

    await expect(GitEngine.commit('file:///repo', 'Save', author)).rejects.toThrow('nothing to commit');
    expect(mockCommit).toHaveBeenCalledTimes(1);
  });
});
