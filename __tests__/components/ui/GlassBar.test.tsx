import React, { createRef } from 'react';
import { Platform, View } from 'react-native';
import { render } from '@testing-library/react-native';

import { GlassBar } from '../../../src/components/ui/GlassBar';
import { BlurScope, BlurSource } from '../../../src/components/ui/BlurScope';

const mockBlurView = jest.fn();
const mockBlurTargetView = jest.fn();

jest.mock('expo-blur', () => {
  const { View: HostView } = jest.requireActual('react-native');
  return {
    __esModule: true,
    BlurView: (props: Record<string, unknown>) => {
      mockBlurView(props);
      return <HostView testID="blur-view" {...props} />;
    },
    BlurTargetView: (props: Record<string, unknown>) => {
      mockBlurTargetView(props);
      return <HostView testID="blur-target" {...props} />;
    },
  };
});

jest.mock('@/contexts/ThemeContext', () => {
  const { SAFE_DEFAULT_TOKENS, SAFE_DEFAULT_THEME } = jest.requireActual('@/contexts/ThemeContext');
  return { useTheme: () => SAFE_DEFAULT_THEME, useTokens: () => SAFE_DEFAULT_TOKENS };
});

const originalOS = Platform.OS;
const originalVersion = Platform.Version;

function setPlatform(os: 'ios' | 'android', version: number | string) {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  Object.defineProperty(Platform, 'Version', { configurable: true, value: version });
}

afterEach(() => {
  setPlatform(originalOS as 'ios' | 'android', originalVersion);
  jest.clearAllMocks();
});

function lastBlurViewProps() {
  return mockBlurView.mock.calls[mockBlurView.mock.calls.length - 1][0];
}

describe('GlassBar', () => {
  it('blurs the surrounding BlurScope source on Android 12+', () => {
    setPlatform('android', 34);
    render(
      <BlurScope>
        <BlurSource>
          <View />
        </BlurSource>
        <GlassBar>
          <View />
        </GlassBar>
      </BlurScope>,
    );

    const targetRef = mockBlurTargetView.mock.calls[0][0].ref;
    expect(lastBlurViewProps().blurTarget).toBe(targetRef);
    expect(lastBlurViewProps().blurMethod).toBe('dimezisBlurViewSdk31Plus');
  });

  it('falls back to a near-opaque surface tint on Android 11 and below, where blur is unsupported', () => {
    setPlatform('android', 30);
    const { getByTestId, queryByTestId } = render(
      <BlurScope>
        <BlurSource>
          <View />
        </BlurSource>
        <GlassBar testID="bar" />
      </BlurScope>,
    );

    expect(queryByTestId('blur-view')).toBeNull();
    expect(getByTestId('bar').props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ backgroundColor: expect.stringMatching(/^#[0-9a-f]{6}f0$/i) })]),
    );
  });

  it('falls back to the surface tint on Android when no BlurScope supplies a target', () => {
    setPlatform('android', 34);
    const { queryByTestId } = render(<GlassBar testID="bar" />);
    expect(queryByTestId('blur-view')).toBeNull();
    expect(queryByTestId('bar')).not.toBeNull();
  });

  it('lets the caller pick the target explicitly, as the tab bar does for its scene', () => {
    setPlatform('android', 34);
    const sceneRef = createRef<View>();
    render(<GlassBar blurTarget={sceneRef} />);
    expect(lastBlurViewProps().blurTarget).toBe(sceneRef);
  });

  it('uses the native backdrop blur on iOS without a blur target', () => {
    setPlatform('ios', '18.0');
    render(<GlassBar />);
    expect(lastBlurViewProps().blurTarget).toBeUndefined();
    expect(mockBlurTargetView).not.toHaveBeenCalled();
  });
});

describe('BlurSource', () => {
  it('renders a plain view outside an Android BlurScope', () => {
    setPlatform('android', 34);
    render(
      <BlurSource>
        <View />
      </BlurSource>,
    );
    expect(mockBlurTargetView).not.toHaveBeenCalled();
  });

  it('does not create a blur target on iOS even inside a BlurScope', () => {
    setPlatform('ios', '18.0');
    render(
      <BlurScope>
        <BlurSource>
          <View />
        </BlurSource>
      </BlurScope>,
    );
    expect(mockBlurTargetView).not.toHaveBeenCalled();
  });
});
