import { getFactory, validateNetworkProviderFields } from '@/services/ai/providerFactory';
import type { AIProviderConfig } from '@/models/AIProvider';

const local: AIProviderConfig = {
  id: 'custom-1',
  name: 'Ollama',
  type: 'openai-compatible',
  isEnabled: true,
  baseURL: 'http://localhost:11434/v1',
  models: [],
};

describe('openai-compatible provider', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it.each([
    ['without a key', undefined, null],
    ['with a key', 'secret', 'Bearer secret'],
  ])('answers %s', async (_name, apiKey, authorization) => {
    const config = { ...local, apiKey };
    const factory = getFactory(config.type);
    validateNetworkProviderFields(config, factory);
    const fetchMock = jest.fn(async () =>
      new Response(
        JSON.stringify({
          id: 'x',
          created: 1,
          model: 'llama3',
          choices: [{ index: 0, message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }],
        }),
        { headers: { 'content-type': 'application/json' } },
      ),
    );
    global.fetch = fetchMock as unknown as typeof fetch;

    const provider = await factory.build(config);
    const result = await provider.languageModel('llama3').doGenerate({
      prompt: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }],
    });

    expect(result.content).toEqual([{ type: 'text', text: 'hi' }]);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://localhost:11434/v1/chat/completions');
    expect(new Headers(init.headers).get('authorization')).toBe(authorization);
  });
});
