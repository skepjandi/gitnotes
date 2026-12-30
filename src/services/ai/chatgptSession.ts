/**
 * The signed-in ChatGPT session ("Sign in with ChatGPT", open-source flow).
 *
 * Tokens are kept under separate SecureStore keys because one combined value
 * would exceed SecureStore's recommended size.
 * https://developers.openai.com/siwc/token-sharing-open-source
 */

import * as SecureStore from 'expo-secure-store';

export const CHATGPT_API_URL = 'https://api.openai.com/v1';
export const CHATGPT_TOKEN_URL = 'https://auth.openai.com/api/accounts/oauth/token';
export const CHATGPT_USAGE_URL = 'https://chatgpt.com/settings/usage';
export const CHATGPT_PLAN_SCOPE = 'chatgpt.tokens.use.direct';

const ACCESS_KEY = 'chatgpt-access-token';
const REFRESH_KEY = 'chatgpt-refresh-token';
const META_KEY = 'chatgpt-session';

/** Deleted on sign-out. The client registration is kept, as OpenAI asks. */
export const CHATGPT_SECRET_KEYS = [ACCESS_KEY, REFRESH_KEY, META_KEY];

const EXPIRY_MARGIN_MS = 60_000;
const SIGNED_OUT_MESSAGE = 'Your ChatGPT session ended. Sign out of ChatGPT in Settings, then sign in again.';

export interface ChatGPTTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope?: string;
  id_token?: string;
}

export async function saveChatGPTSession(tokens: ChatGPTTokenResponse, clientId: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_KEY, tokens.refresh_token);
  await SecureStore.setItemAsync(ACCESS_KEY, tokens.access_token);
  await SecureStore.setItemAsync(
    META_KEY,
    JSON.stringify({ clientId, expiresAt: Date.now() + tokens.expires_in * 1000 }),
  );
}

async function clearChatGPTSession(): Promise<void> {
  await Promise.all(CHATGPT_SECRET_KEYS.map((key) => SecureStore.deleteItemAsync(key)));
}

async function readMeta(): Promise<{ clientId: string; expiresAt: number }> {
  const raw = await SecureStore.getItemAsync(META_KEY);
  if (!raw) throw new Error(SIGNED_OUT_MESSAGE);
  return JSON.parse(raw) as { clientId: string; expiresAt: number };
}

async function refresh(clientId: string): Promise<string> {
  const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
  if (!refreshToken) throw new Error(SIGNED_OUT_MESSAGE);

  const response = await fetch(CHATGPT_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      refresh_token: refreshToken,
      resource: CHATGPT_API_URL,
    }).toString(),
  });

  if (!response.ok) {
    const body = await response.text();
    // Only a rejected token ends the session; outages keep it for a later retry.
    if (/invalid_grant|invalid_refresh_token|token_expired|refresh_token_/.test(body)) {
      await clearChatGPTSession();
      throw new Error(SIGNED_OUT_MESSAGE);
    }
    throw new Error(`Could not renew the ChatGPT session (HTTP ${response.status}). Please try again.`);
  }

  const tokens = (await response.json()) as ChatGPTTokenResponse;
  await saveChatGPTSession(tokens, clientId);
  return tokens.access_token;
}

let pendingRefresh: Promise<string> | null = null;

export async function getChatGPTAccessToken(): Promise<string> {
  const { clientId, expiresAt } = await readMeta();
  if (expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
    const accessToken = await SecureStore.getItemAsync(ACCESS_KEY);
    if (accessToken) return accessToken;
  }
  // Refresh tokens rotate, so concurrent callers must share one refresh.
  pendingRefresh ??= refresh(clientId).finally(() => {
    pendingRefresh = null;
  });
  return pendingRefresh;
}

/** Ends the session with OpenAI, then forgets it. Local tokens go even when offline. */
export async function signOutChatGPT(): Promise<void> {
  try {
    const refreshToken = await SecureStore.getItemAsync(REFRESH_KEY);
    if (refreshToken) {
      const { clientId } = await readMeta();
      const discovery = await fetch('https://auth.openai.com/.well-known/openid-configuration');
      const { revocation_endpoint: endpoint } = (await discovery.json()) as { revocation_endpoint?: string };
      if (endpoint) {
        await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            token: refreshToken,
            token_type_hint: 'refresh_token',
            client_id: clientId,
          }).toString(),
        });
      }
    }
  } catch (error) {
    console.warn('[chatgpt] Remote sign-out was not confirmed:', error);
  } finally {
    await clearChatGPTSession();
  }
}

export async function listChatGPTModels(): Promise<Array<{ slug: string; display_name?: string }>> {
  const response = await fetch(`${CHATGPT_API_URL}/models`, {
    headers: { Authorization: `Bearer ${await getChatGPTAccessToken()}` },
  });
  if (!response.ok) throw new Error(`Could not load ChatGPT models (HTTP ${response.status}).`);
  const body = (await response.json()) as {
    models?: Array<{ slug: string; display_name?: string; visibility?: string }>;
  };
  return (body.models ?? []).filter((model) => model.visibility === 'list');
}
