import React from 'react';
import { Platform, View } from 'react-native';
import { render } from '@testing-library/react-native';

import {
  TabSceneBlurProvider,
  TabSceneBlurTarget,
  useSceneBlurTarget,
} from '../../../src/components/ui/TabSceneBlur';
import { NEUMORPHIC_DARK, FLAT_DARK, FLAT_LIGHT, NEUMORPHIC_LIGHT, NEUTRAL_BRUTALIST_DARK, NEUTRAL_BRUTALIST_LIGHT, RETROFUTURISTIC_DARK, RETROFUTURISTIC_LIGHT, TERMINAL_MONO_DARK, TERMINAL_MONO_LIGHT, CRT_GREEN_DARK, CRT_GREEN_LIGHT, DEVELOPER_DESK_DARK, DEVELOPER_DESK_LIGHT, contrastRatio } from '../../../src/theme/tokens';

jest.mock('expo-blur', () => {
  const { View: HostView } = jest.requireActual('react-native');
  return { __esModule: true, BlurView: HostView, BlurTargetView: HostView };
});

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_TOKENS } = jest.requireActual('@/contexts/ThemeContext');
  return { useTokens: () => SAFE_DEFAULT_TOKENS };
});

const originalOS = Platform.OS;
afterEach(() => Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS }));

function Probe({ routeKey, onTarget }: { routeKey: string; onTarget: (ref: unknown) => void }) {
  onTarget(useSceneBlurTarget(routeKey));
  return null;
}

describe('tab scene blur targets', () => {
  it('gives the tab bar the same ref a lazily mounted scene later attaches, whichever renders first', () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    const seen: unknown[] = [];
    const tree = (withScene: boolean) => (
      <TabSceneBlurProvider>
        <Probe routeKey="NotesTab-1" onTarget={(ref) => seen.push(ref)} />
        {withScene ? (
          <TabSceneBlurTarget routeKey="NotesTab-1">
            <View />
          </TabSceneBlurTarget>
        ) : null}
      </TabSceneBlurProvider>
    );

    const { rerender } = render(tree(false));
    rerender(tree(true));

    expect(seen[0]).not.toBeNull();
    expect(seen[seen.length - 1]).toBe(seen[0]);
  });

  it('keeps one ref per route', () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    const refs: Record<string, unknown> = {};
    render(
      <TabSceneBlurProvider>
        <Probe routeKey="a" onTarget={(ref) => (refs.a = ref)} />
        <Probe routeKey="b" onTarget={(ref) => (refs.b = ref)} />
      </TabSceneBlurProvider>,
    );
    expect(refs.a).not.toBe(refs.b);
  });

  it('returns no target off Android', () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'ios' });
    let target: unknown = 'unset';
    render(
      <TabSceneBlurProvider>
        <Probe routeKey="a" onTarget={(ref) => (target = ref)} />
      </TabSceneBlurProvider>,
    );
    expect(target).toBeNull();
  });
});

describe('tab pill edge', () => {
  const palettes = {
    NEUMORPHIC_DARK, NEUMORPHIC_LIGHT, FLAT_DARK, FLAT_LIGHT, NEUTRAL_BRUTALIST_DARK, NEUTRAL_BRUTALIST_LIGHT,
    RETROFUTURISTIC_DARK, RETROFUTURISTIC_LIGHT, TERMINAL_MONO_DARK, TERMINAL_MONO_LIGHT,
    CRT_GREEN_DARK, CRT_GREEN_LIGHT, DEVELOPER_DESK_DARK, DEVELOPER_DESK_LIGHT,
  };

  it.each(Object.entries(palettes))('%s: the palette border is distinguishable from the pill surface', (_name, palette) => {
    expect(contrastRatio(palette.border, palette.surface)).toBeGreaterThan(1.05);
  });
});
