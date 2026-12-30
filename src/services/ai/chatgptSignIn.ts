/**
 * "Continue with ChatGPT": OAuth with PKCE, returning to a listener on
 * 127.0.0.1 (the only callback OpenAI accepts for open-source apps).
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Buffer } from 'buffer';
import { generatePkceVerifier, generateS256Challenge } from '../GitHubOAuthService';
import {
  CHATGPT_API_URL,
  CHATGPT_PLAN_SCOPE,
  CHATGPT_TOKEN_URL,
  saveChatGPTSession,
  type ChatGPTTokenResponse,
} from './chatgptSession';

const CALLBACK_PATH = '/auth/callback';
const APP_REDIRECT_URL = 'gitnotes://oauth/chatgpt';
const ISSUER = 'https://auth.openai.com';
/** The install's id and, once registered, the client id OpenAI issued to it. */
const REGISTRATION_KEY = 'chatgpt-registration';

interface Registration {
  hostId: string;
  clientId?: string;
}

async function startCallbackListener() {
  const { default: TcpSocket } = await import('react-native-tcp-socket');
  let receive: (params: URLSearchParams) => void;
  const params = new Promise<URLSearchParams>((resolve) => {
    receive = resolve;
  });

  const server = TcpSocket.createServer((socket) => {
    let request = '';
    socket.on('data', (chunk) => {
      request += chunk.toString();
      if (!request.includes('\r\n')) return;
      const target = request.split(' ')[1] ?? '';
      if (!target.startsWith(`${CALLBACK_PATH}?`)) {
        socket.end('HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
        return;
      }
      // The redirect closes the browser session and brings the app back.
      socket.end(
        `HTTP/1.1 302 Found\r\nLocation: ${APP_REDIRECT_URL}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n`,
      );
      receive(new URLSearchParams(target.slice(target.indexOf('?') + 1)));
    });
    socket.on('error', (error) => console.warn('[chatgpt] Callback socket failed:', error));
  });

  const port = await new Promise<number>((resolve, reject) => {
    server.on('error', reject);
    server.listen({ port: 0, host: '127.0.0.1' }, () => resolve((server.address() as { port: number }).port));
  });

  return { redirectUri: `http://127.0.0.1:${port}${CALLBACK_PATH}`, params, close: () => server.close() };
}

/**
 * The token arrives straight from OpenAI over TLS, which OpenID Connect Core
 * 3.1.3.7 accepts in place of a signature check; the claims are still checked.
 */
function verifyIdToken(idToken: string | undefined, clientId: string, nonce: string): void {
  if (!idToken) throw new Error('ChatGPT did not return an identity token.');
  const claims = JSON.parse(Buffer.from(idToken.split('.')[1], 'base64').toString('utf8')) as {
    iss?: string;
    aud?: string | string[];
    exp?: number;
    nonce?: string;
  };
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (claims.iss !== ISSUER || !audience.includes(clientId) || claims.nonce !== nonce
    || (claims.exp ?? 0) * 1000 < Date.now()) {
    throw new Error('ChatGPT returned an identity token that does not match this sign-in.');
  }
}

/** `null` when the user closes or declines; `firstTime` drives the one-off welcome. */
export async function signInWithChatGPT(): Promise<{ firstTime: boolean } | null> {
  const stored = await AsyncStorage.getItem(REGISTRATION_KEY);
  const registration: Registration = stored
    ? JSON.parse(stored)
    : { hostId: `urn:uuid:${Crypto.randomUUID()}` };
  const firstTime = !registration.clientId;

  const verifier = await generatePkceVerifier();
  const state = await generatePkceVerifier();
  const nonce = await generatePkceVerifier();
  const listener = await startCallbackListener();

  try {
    const query = new URLSearchParams({
      client_id: registration.clientId ?? 'dynamic_agent_client',
      ...(firstTime ? { agent_name_hint: 'GitNotes' } : {}),
      ext_agent_host_id: registration.hostId,
      response_type: 'code',
      redirect_uri: listener.redirectUri,
      scope: `openid profile email offline_access resource.invoke ${CHATGPT_PLAN_SCOPE}`,
      resource: CHATGPT_API_URL,
      state,
      nonce,
      code_challenge: await generateS256Challenge(verifier),
      code_challenge_method: 'S256',
    });

    const browser = WebBrowser.openAuthSessionAsync(
      `${ISSUER}/api/accounts/authorize?${query.toString()}`,
      APP_REDIRECT_URL,
    );
    const params = await Promise.race([
      listener.params,
      // A successful session follows the callback, so wait for that instead.
      browser.then((result) => (result.type === 'success' ? listener.params : null)),
    ]);
    if (!params) return null;
    if (params.get('state') !== state) {
      throw new Error('The sign-in response did not match this request. Please try again.');
    }
    if (params.get('error') === 'access_denied') return null;

    const code = params.get('code');
    const clientId = params.get('client_id') ?? registration.clientId;
    if (!code || !clientId) throw new Error('ChatGPT sign-in was not completed. Please try again.');
    // Kept before the exchange so a failed one does not register a second app.
    await AsyncStorage.setItem(REGISTRATION_KEY, JSON.stringify({ ...registration, clientId }));

    const response = await fetch(CHATGPT_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        code,
        code_verifier: verifier,
        redirect_uri: listener.redirectUri,
        resource: CHATGPT_API_URL,
      }).toString(),
    });
    if (!response.ok) throw new Error(`ChatGPT sign-in failed (HTTP ${response.status}). Please try again.`);

    const tokens = (await response.json()) as ChatGPTTokenResponse;
    verifyIdToken(tokens.id_token, clientId, nonce);
    if (!tokens.scope?.split(' ').includes(CHATGPT_PLAN_SCOPE)) {
      throw new Error('ChatGPT plan use was not allowed. Sign in again and allow it to use AI.');
    }
    await saveChatGPTSession(tokens, clientId);
    return { firstTime };
  } finally {
    listener.close();
  }
}
