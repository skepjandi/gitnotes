/**
 * OpenRouter sign-in (OAuth PKCE).
 *
 * The result is an ordinary API key billed to the user's OpenRouter credits, so
 * it is stored and used like a pasted key.
 *
 * OpenRouter does not redirect to custom schemes, so the callback is a page on
 * gitnotes.org (`public/auth/openrouter.html` in gitnotes-landing) that forwards
 * the query string to `APP_REDIRECT_URL`.
 */

import axios from 'axios';
import * as WebBrowser from 'expo-web-browser';
import { generatePkceVerifier, generateS256Challenge } from '../GitHubOAuthService';

export const OPENROUTER_BASE_URL = 'https://openrouter.ai/api/v1';
const CALLBACK_URL = 'https://gitnotes.org/auth/openrouter';
const APP_REDIRECT_URL = 'gitnotes://oauth/openrouter';

/** Returns the user's new API key, or `null` when they close or decline the sign-in. */
export async function signInWithOpenRouter(): Promise<string | null> {
  const verifier = await generatePkceVerifier();
  const state = await generatePkceVerifier();
  const query = new URLSearchParams({
    callback_url: CALLBACK_URL,
    code_challenge: await generateS256Challenge(verifier),
    code_challenge_method: 'S256',
    state,
    key_label: 'GitNotes',
  });

  const result = await WebBrowser.openAuthSessionAsync(
    `https://openrouter.ai/auth?${query.toString()}`,
    APP_REDIRECT_URL,
  );
  if (result.type !== 'success') return null;

  const params = new URL(result.url).searchParams;
  const code = params.get('code');
  // A denial carries neither `code` nor `state`.
  if (!code) return null;
  if (params.get('state') !== state) {
    throw new Error('The sign-in response did not match this request. Please try again.');
  }

  const response = await axios.post<{ key?: string }>(
    `${OPENROUTER_BASE_URL}/auth/keys`,
    { code, code_verifier: verifier, code_challenge_method: 'S256' },
    { timeout: 10000 },
  );
  if (!response.data.key) {
    throw new Error('OpenRouter did not return an API key.');
  }
  return response.data.key;
}
