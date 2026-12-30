import * as SecureStore from 'expo-secure-store';
import { chatgptFetch } from '../../../src/services/ai/chatgptFetch';
import { getChatGPTAccessToken, saveChatGPTSession } from '../../../src/services/ai/chatgptSession';
import { canUseProvider } from '../../../src/services/ai/aiEntitlement';

const tokens = { access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 3600 };

const sse = (...events: object[]) => events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join('');

describe('ChatGPT plan requests', () => {
  const originalFetch = global.fetch;
  const fetchMock = jest.fn();

  beforeEach(async () => {
    const store = new Map<string, string>();
    jest.spyOn(SecureStore, 'setItemAsync').mockImplementation(async (key, value) => { store.set(key, value); });
    jest.spyOn(SecureStore, 'getItemAsync').mockImplementation(async (key) => store.get(key) ?? null);
    jest.spyOn(SecureStore, 'deleteItemAsync').mockImplementation(async (key) => { store.delete(key); });
    fetchMock.mockReset();
    global.fetch = fetchMock;
    await saveChatGPTSession(tokens, 'oaiapp_1');
  });

  afterAll(() => { global.fetch = originalFetch; });

  const send = (body: object) =>
    chatgptFetch('https://api.openai.com/v1/responses', { method: 'POST', body: JSON.stringify(body) });

  it('reshapes a request into what plan usage accepts', async () => {
    fetchMock.mockResolvedValue(new Response(''));
    const tool = { type: 'function', name: 'read_note' };

    await send({
      model: 'm',
      stream: true,
      temperature: 1,
      max_output_tokens: 5,
      tools: [tool],
      input: [{ role: 'system', content: 'be brief' }],
    });

    const init = fetchMock.mock.calls[0][1];
    expect(init.headers.get('Authorization')).toBe('Bearer access-1');
    expect(JSON.parse(init.body)).toEqual({
      model: 'm',
      stream: true,
      store: false,
      input: [
        { type: 'additional_tools', role: 'developer', tools: [tool] },
        { role: 'developer', content: 'be brief' },
      ],
    });
  });

  it('answers a non-streaming call with one JSON response', async () => {
    const item = { type: 'message', content: [] };
    fetchMock.mockResolvedValue(new Response(sse(
      { type: 'response.output_item.done', output_index: 0, item },
      { type: 'response.completed', response: { id: 'r1', output: [] } },
    )));

    const response = await send({ model: 'm', input: [] });

    await expect(response.json()).resolves.toEqual({ id: 'r1', output: [item] });
  });

  it('turns a failed event into an error response', async () => {
    fetchMock.mockResolvedValue(new Response(sse(
      { type: 'response.failed', response: { error: { code: 'subscription_sharing_usage_limit_exceeded' } } },
    )));

    const response = await send({ model: 'm', input: [] });

    expect(response.ok).toBe(false);
    await expect(response.text()).resolves.toContain('usage_limit_exceeded');
  });

  it('refreshes an expired token once for concurrent callers', async () => {
    await saveChatGPTSession({ ...tokens, expires_in: 0 }, 'oaiapp_1');
    fetchMock.mockImplementation(async () =>
      new Response(JSON.stringify({ access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 3600 })));

    await expect(Promise.all([getChatGPTAccessToken(), getChatGPTAccessToken()]))
      .resolves.toEqual(['access-2', 'access-2']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ends the session only when the refresh token is rejected', async () => {
    await saveChatGPTSession({ ...tokens, expires_in: 0 }, 'oaiapp_1');

    fetchMock.mockResolvedValueOnce(new Response('', { status: 503 }));
    await expect(getChatGPTAccessToken()).rejects.toThrow('Please try again');
    await expect(SecureStore.getItemAsync('chatgpt-refresh-token')).resolves.toBe('refresh-1');

    fetchMock.mockResolvedValueOnce(new Response('{"error":"invalid_grant"}', { status: 400 }));
    await expect(getChatGPTAccessToken()).rejects.toThrow('sign in again');
    await expect(SecureStore.getItemAsync('chatgpt-refresh-token')).resolves.toBeNull();
  });
});

describe('AI entitlement', () => {
  it('gives free users ChatGPT only', () => {
    expect(canUseProvider({ type: 'chatgpt' }, false)).toBe(true);
    for (const type of ['openai-compatible', 'anthropic', 'apple', 'llama'] as const) {
      expect(canUseProvider({ type }, false)).toBe(false);
      expect(canUseProvider({ type }, true)).toBe(true);
    }
  });
});
