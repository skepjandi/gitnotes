import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { PreviewSpacingRow } from '../../../src/components/settings/PreviewSpacingRow';
import { usePreviewSpacingStore } from '../../../src/stores/previewSpacingStore';

let mockAccent = '#0a84ff';

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_TOKENS, SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return {
    useTheme: () => SAFE_DEFAULT_THEME,
    useTokens: () => ({ ...SAFE_DEFAULT_TOKENS, colors: { ...SAFE_DEFAULT_TOKENS.colors, accent: mockAccent } }),
  };
});

jest.mock('../../../src/utils/haptics', () => ({ HapticService: { selection: jest.fn(), light: jest.fn() } }));

const colors = { text: '#000', textSecondary: '#666' };

function flatten(style: unknown): Record<string, unknown> {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten));
  return style && typeof style === 'object' ? (style as Record<string, unknown>) : {};
}

type Json = { props?: { testID?: string; style?: unknown }; children?: (Json | string)[] | null };

function find(node: Json | string | null | undefined, predicate: (n: Json) => boolean): Json | undefined {
  if (!node || typeof node === 'string') return undefined;
  if (predicate(node)) return node;
  for (const child of node.children ?? []) {
    const found = find(child, predicate);
    if (found) return found;
  }
  return undefined;
}

function chipStyle(tree: Json | null, option: string) {
  const chip = find(tree, (n) => n.props?.testID === `settings.chip.preview-spacing-${option}`);
  const surface = find(chip, (n) => {
    const style = flatten(n.props?.style);
    return style.borderColor !== undefined;
  });
  return flatten(surface?.props?.style);
}

describe('PreviewSpacingRow chips', () => {
  beforeEach(() => {
    mockAccent = '#0a84ff';
    usePreviewSpacingStore.setState({ spacing: 'relaxed' });
  });

  it('draws the selected option with a thick accent border and a tinted fill, and the others with a hairline', () => {
    const { toJSON } = render(<PreviewSpacingRow colors={colors} />);

    const selected = chipStyle(toJSON() as Json, 'relaxed');
    expect(selected.borderColor).toBe('#0a84ff');
    expect(selected.borderWidth).toBeGreaterThanOrEqual(1.5);
    expect(selected.backgroundColor).toBe('#0a84ff1F');

    const unselected = chipStyle(toJSON() as Json, 'compact');
    expect(unselected.borderWidth).toBe(StyleSheet.hairlineWidth);
    expect(unselected.backgroundColor).toBe('transparent');
  });

  it('keeps a valid fill when the accent is not a 6-digit hex colour', () => {
    mockAccent = 'rgb(10, 132, 255)';
    const { toJSON } = render(<PreviewSpacingRow colors={colors} />);

    const selected = chipStyle(toJSON() as Json, 'relaxed');
    expect(selected.borderColor).toBe('rgb(10, 132, 255)');
    const { SAFE_DEFAULT_TOKENS } = jest.requireActual('@/contexts/ThemeContext');
    expect(selected.backgroundColor).toBe(SAFE_DEFAULT_TOKENS.colors.surfaceSecondary);
  });
});
