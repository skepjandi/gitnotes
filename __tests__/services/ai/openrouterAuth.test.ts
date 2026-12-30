import axios from 'axios';
import * as WebBrowser from 'expo-web-browser';
import { signInWithOpenRouter } from '../../../src/services/ai/openrouterAuth';

jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({
  getRandomBytesAsync: jest.fn(async (size: number) => new Uint8Array(size).fill(7)),
  digestStringAsync: jest.fn(async () => 'challenge+/='),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { BASE64: 'base64' },
}));

const openSession = WebBrowser.openAuthSessionAsync as jest.Mock;

/** Answers the auth session with a callback built from the request's own `state`. */
const respond = (query: (state: string) => string) =>
  openSession.mockImplementation(async (authUrl: string) => ({
    type: 'success',
    url: `gitnotes://oauth/openrouter?${query(new URL(authUrl).searchParams.get('state')!)}`,
  }));

describe('signInWithOpenRouter', () => {
  let post: jest.SpyInstance;

  beforeEach(() => {
    openSession.mockReset();
    post = jest.spyOn(axios, 'post').mockResolvedValue({ data: { key: 'sk-or-test' } });
  });

  afterEach(() => post.mockRestore());

  it('exchanges the returned code for a key', async () => {
    respond((state) => `code=abc&state=${encodeURIComponent(state)}`);

    await expect(signInWithOpenRouter()).resolves.toBe('sk-or-test');
    expect(post.mock.calls[0][1]).toMatchObject({ code: 'abc', code_challenge_method: 'S256' });
  });

  it('returns null without an exchange when the user closes the browser', async () => {
    openSession.mockResolvedValue({ type: 'cancel' });

    await expect(signInWithOpenRouter()).resolves.toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('returns null without an exchange when the user declines', async () => {
    respond(() => 'error=access_denied');

    await expect(signInWithOpenRouter()).resolves.toBeNull();
    expect(post).not.toHaveBeenCalled();
  });

  it('rejects a callback for a different request', async () => {
    respond(() => 'code=abc&state=forged');

    await expect(signInWithOpenRouter()).rejects.toThrow('did not match');
    expect(post).not.toHaveBeenCalled();
  });
});
