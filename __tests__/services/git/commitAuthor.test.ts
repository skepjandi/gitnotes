import { withAuthorFallbacks } from '../../../src/services/git/commitAuthor';

describe('withAuthorFallbacks', () => {
  it('fills an empty email so libgit2 accepts the signature', () => {
    expect(withAuthorFallbacks({ name: 'octocat', email: '' })).toEqual({
      name: 'octocat',
      email: 'gitnotes@local',
    });
  });

  it('fills a blank name and keeps a real email, trimming both', () => {
    expect(withAuthorFallbacks({ name: '   ', email: ' me@example.com ' })).toEqual({
      name: 'GitNotes',
      email: 'me@example.com',
    });
  });
});
