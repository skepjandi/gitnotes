import React from 'react';
import { render } from '@testing-library/react-native';

// react-native-marked ships untranspiled ESM; only the Renderer base class is needed here.
jest.mock('react-native-marked', () => ({
  Renderer: class {
    private keyCounter = 0;
    getKey() {
      this.keyCounter += 1;
      return this.keyCounter;
    }
  },
  ReactComponentRegistryProvider: ({ children }: { children: React.ReactNode }) => children,
  useMarkdownWithComponents: () => [],
}));

import StructuredRenderer from '../../src/components/StructuredRenderer';
import { NotePreviewRenderer } from '../../src/utils/markdownRenderer';
import type { NeorgContentBlock } from '../../src/services/NeorgContentParser';

const DIAGRAM = 'pie title Distribution\n    "A" : 40';
const DART = 'void main() {}';

function codeBlock(language: string, content: string): NeorgContentBlock {
  return { type: 'code', code: { language, content } } as NeorgContentBlock;
}

describe('NotePreviewRenderer.code', () => {
  const renderer = new NotePreviewRenderer({ colors: { primary: '#00f', text: '#000' }, isDark: false });

  test('renders a mermaid fence as a diagram', () => {
    const view = render(<>{renderer.code(DIAGRAM, 'mermaid')}</>);
    expect(view.getByTestId('mermaid-view.container')).toBeTruthy();
    expect(view.queryByTestId('code-block-token')).toBeNull();
  });

  test('keeps other languages as a highlighted code block', () => {
    const view = render(<>{renderer.code(DART, 'dart')}</>);
    expect(view.queryByTestId('mermaid-view.container')).toBeNull();
    expect(view.getAllByTestId('code-block-token').length).toBeGreaterThan(0);
  });
});

describe('StructuredRenderer code blocks', () => {
  test('renders a mermaid block as a diagram', () => {
    const view = render(<StructuredRenderer blocks={[codeBlock('mermaid', DIAGRAM)]} />);
    expect(view.getByTestId('mermaid-view.container')).toBeTruthy();
  });

  test('keeps other languages as a code block', () => {
    const view = render(<StructuredRenderer blocks={[codeBlock('dart', DART)]} />);
    expect(view.queryByTestId('mermaid-view.container')).toBeNull();
    expect(view.getAllByTestId('code-block-token').length).toBeGreaterThan(0);
  });
});
