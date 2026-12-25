import { normalizeInstanceBaseUrl } from '@/services/git/GitHost';

describe('normalizeInstanceBaseUrl', () => {
  it.each([
    ['gitea', 'https://git.example.com', 'https://git.example.com/api/v1'],
    ['forgejo', ' https://git.example.com/ ', 'https://git.example.com/api/v1'],
    ['gitlab', 'https://git.example.com', 'https://git.example.com/api/v4'],
    ['gitea', 'http://nas.local:3000/gitea', 'http://nas.local:3000/gitea/api/v1'],
    ['gitea', 'https://git.example.com/api/v1/', 'https://git.example.com/api/v1'],
    ['gitlab', 'https://git.example.com/api/v4', 'https://git.example.com/api/v4'],
  ] as const)('%s: %s', (provider, typed, expected) => {
    expect(normalizeInstanceBaseUrl(provider, typed)).toBe(expected);
  });

  it.each([null, undefined, '', '  '])('treats %p as the public instance', (typed) => {
    expect(normalizeInstanceBaseUrl('gitea', typed)).toBeNull();
  });
});
