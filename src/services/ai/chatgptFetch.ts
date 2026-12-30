/**
 * Adapts AI SDK Responses requests to what ChatGPT plan usage accepts.
 * https://developers.openai.com/siwc/token-sharing-open-source/preview-limitations
 */

import { getChatGPTAccessToken } from './chatgptSession';

const UNSUPPORTED_FIELDS = [
  'conversation',
  'max_output_tokens',
  'max_tool_calls',
  'metadata',
  'previous_response_id',
  'temperature',
  'top_logprobs',
  'top_p',
  'truncation',
  'user',
];

function adaptBody(body: Record<string, unknown>): void {
  for (const field of UNSUPPORTED_FIELDS) delete body[field];
  body.store = false;
  body.stream = true;

  const input = (body.input as Array<Record<string, unknown>>).map((item) =>
    item.role === 'system' ? { ...item, role: 'developer' } : item,
  );
  const tools = body.tools as unknown[] | undefined;
  // Top-level function tools are not accepted; they travel as an input item.
  if (tools?.length) input.unshift({ type: 'additional_tools', role: 'developer', tools });
  delete body.tools;
  body.input = input;
}

/** Folds an event stream into the single JSON response a non-streaming call expects. */
function collectResponse(events: string): Response {
  const items: unknown[] = [];
  for (const line of events.split('\n')) {
    if (!line.startsWith('data:')) continue;
    const data = line.slice(5).trim();
    if (!data || data === '[DONE]') continue;
    const event = JSON.parse(data);
    if (event.type === 'response.output_item.done') items[event.output_index] = event.item;
    if (event.type === 'response.completed' || event.type === 'response.incomplete') {
      const output = event.response.output?.length ? event.response.output : items;
      return jsonResponse({ ...event.response, output }, 200);
    }
    if (event.type === 'response.failed' || event.type === 'error') {
      return jsonResponse({ error: event.response?.error ?? event.error ?? event }, 400);
    }
  }
  return jsonResponse({ error: { message: 'ChatGPT ended the response early.' } }, 502);
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

export const chatgptFetch: typeof fetch = async (input, init) => {
  const body = JSON.parse(init?.body as string) as Record<string, unknown>;
  const wantsStream = body.stream === true;
  adaptBody(body);

  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${await getChatGPTAccessToken()}`);
  const response = await fetch(input, { ...init, headers, body: JSON.stringify(body) });

  if (wantsStream || !response.ok) return response;
  return collectResponse(await response.text());
};
