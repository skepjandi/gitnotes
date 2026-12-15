import React from 'react';
import { act, render } from '@testing-library/react-native';
import { View } from 'react-native';

import MermaidView, { isMermaidLanguage, parseMermaidMessage } from '../../src/components/MermaidView';

const SOURCE = 'pie title Distribution\n    "A" : 40\n    "B" : 60';

type WebViewProps = { onMessage: (e: unknown) => void; injectedJavaScript: string };

function getWebViewProps(view: ReturnType<typeof render>): WebViewProps {
  const node = view.UNSAFE_getAllByType(View).find((candidate) => candidate.props.onMessage);
  if (!node) throw new Error('WebView not rendered');
  return node.props as WebViewProps;
}

function sendMessage(view: ReturnType<typeof render>, data: string) {
  const { onMessage } = getWebViewProps(view);
  act(() => {
    onMessage({ nativeEvent: { data } });
  });
}

describe('isMermaidLanguage', () => {
  test.each([
    ['mermaid', true],
    [' Mermaid ', true],
    ['js', false],
    [undefined, false],
  ])('%s -> %s', (language, expected) => {
    expect(isMermaidLanguage(language)).toBe(expected);
  });
});

describe('parseMermaidMessage', () => {
  test('parses height and error payloads', () => {
    expect(parseMermaidMessage('{"h":240}')).toEqual({ height: 240 });
    expect(parseMermaidMessage('{"error":"Parse error"}')).toEqual({ error: 'Parse error' });
  });

  test('ignores invalid payloads', () => {
    expect(parseMermaidMessage('nope')).toBeNull();
    expect(parseMermaidMessage('{"h":0}')).toBeNull();
  });
});

describe('MermaidView', () => {
  test('embeds the diagram source in the injected script', () => {
    const view = render(<MermaidView code={SOURCE} isDark={false} />);
    const script = getWebViewProps(view).injectedJavaScript;
    expect(script).toContain(JSON.stringify(SOURCE));
    expect(script).toContain('"default"');
  });

  test('resizes the container to the reported height', () => {
    const view = render(<MermaidView code={SOURCE} isDark />);
    sendMessage(view, '{"h":321}');
    expect(view.getByTestId('mermaid-view.container').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ height: 321 })]),
    );
  });

  test('falls back to the code block when rendering fails', () => {
    const view = render(<MermaidView code={SOURCE} isDark={false} />);
    sendMessage(view, '{"error":"Parse error"}');
    expect(view.queryByTestId('mermaid-view.container')).toBeNull();
    expect(view.getAllByTestId('code-block-token').length).toBeGreaterThan(0);
  });

  test('retries rendering when the code changes after an error', () => {
    const view = render(<MermaidView code="pie title" isDark={false} />);
    sendMessage(view, '{"error":"Parse error"}');
    expect(view.queryByTestId('mermaid-view.container')).toBeNull();

    view.rerender(<MermaidView code={SOURCE} isDark={false} />);
    expect(view.getByTestId('mermaid-view.container')).toBeTruthy();
    expect(getWebViewProps(view).injectedJavaScript).toContain(JSON.stringify(SOURCE));
  });
});
