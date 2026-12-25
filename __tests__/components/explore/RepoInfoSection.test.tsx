import React from 'react';
import { render, waitFor, within } from '@testing-library/react-native';

import { RepoInfoSection } from '@/components/explore/RepoInfoSection';
import * as GitEngine from '@/services/git/engine/GitEngine';

const mockFetchHead = { exists: true, lastModified: 0 };

jest.mock('expo-file-system', () => ({ File: jest.fn(() => mockFetchHead) }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn() }) }));
jest.mock('@/contexts/ThemeContext', () => ({
  ...jest.requireActual('@/contexts/ThemeContext'),
  useTokens: () => ({ colors: {} }),
}));
jest.mock('@/components/ui/Button', () => ({ Button: () => null, ButtonText: () => null }));
jest.mock('@/services/git/GitFsService', () => ({ GitFsService: { isCloned: jest.fn(async () => true) } }));
jest.mock('@/services/git/manualSync', () => ({ syncNow: jest.fn() }));
jest.mock('@/stores/repoStore', () => ({ useRepoStore: jest.fn() }));
jest.mock('@/services/git/engine/GitEngine', () => ({ repoInfo: jest.fn(), listRemotes: jest.fn() }));

const repo = { id: 'r1', name: 'notes', path: 'me/notes', localPath: 'file:///docs/GitNotes/me/notes' };
const status = { branch: 'main', currentBranch: 'main', branches: [], ahead: 2, behind: 1 };

describe('RepoInfoSection', () => {
  beforeEach(() => {
    jest.mocked(GitEngine.repoInfo).mockResolvedValue({ totalCommits: 3, isClean: true } as never);
    jest.mocked(GitEngine.listRemotes).mockResolvedValue([
      { name: 'backup', url: 'https://other.example/me/notes.git', fetchSpecs: [], pushSpecs: [] },
      { name: 'origin', url: 'https://git.example/me/notes.git', fetchSpecs: [], pushSpecs: [] },
    ]);
    mockFetchHead.exists = true;
    mockFetchHead.lastModified = Date.now() - 5 * 60_000;
  });

  it('shows where the clone comes from and when it was last fetched', async () => {
    const { getByTestId } = render(<RepoInfoSection repo={repo} status={status} active onChanged={jest.fn()} />);

    await waitFor(() => {
      expect(within(getByTestId('explore.info.remote')).getByText('https://git.example/me/notes.git')).toBeTruthy();
    });
    expect(within(getByTestId('explore.info.lastsync')).getByText('5m ago')).toBeTruthy();
    expect(within(getByTestId('explore.info.aheadbehind')).getByText('2 / 1')).toBeTruthy();
  });

  it('says never for a clone that was not fetched yet', async () => {
    mockFetchHead.exists = false;
    const { getByTestId } = render(<RepoInfoSection repo={repo} status={status} active onChanged={jest.fn()} />);

    await waitFor(() => expect(within(getByTestId('explore.info.commits')).getByText('3')).toBeTruthy());
    expect(within(getByTestId('explore.info.lastsync')).getByText('never')).toBeTruthy();
  });
});
