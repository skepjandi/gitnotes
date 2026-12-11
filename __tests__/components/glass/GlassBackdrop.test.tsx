/**
 * The capture loop behind the glass: surfaces hide while the screen is photographed so they are
 * not part of their own backdrop, the picture is published with the scale the shader needs, a touch
 * calms the bend until the next picture, and a device that cannot capture stops trying.
 */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import type { GlassBackdropValue } from '@/components/glass/GlassBackdrop';

const mockImage = (width: number, height: number) => ({ width: () => width, height: () => height, dispose: jest.fn() });

const mockCapture = jest.fn();
const mockSoft = mockImage(300, 600);

jest.mock('react-native', () => {
  const React = require('react');
  const View = React.forwardRef((props: Record<string, unknown>, ref: React.Ref<unknown>) => {
    React.useImperativeHandle(ref, () => ({
      measureInWindow: (cb: (x: number, y: number) => void) => cb(0, 24),
    }));
    return React.createElement('View', props, props.children);
  });
  View.displayName = 'View';
  return {
    View,
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios },
    PixelRatio: { get: () => 3 },
    StyleSheet: { create: (s: object) => s, flatten: (s: object) => s },
    AppState: { currentState: 'active', addEventListener: () => ({ remove: jest.fn() }) },
    AccessibilityInfo: { addEventListener: () => ({ remove: jest.fn() }) },
    useColorScheme: () => 'light',
  };
});

jest.mock('react-native-reanimated', () => {
  const React = require('react');
  return {
    useSharedValue: (initial: number) => React.useRef({ value: initial }).current,
    withTiming: (to: number) => to,
  };
});

jest.mock('@shopify/react-native-skia', () => ({
  FilterMode: { Linear: 1 },
  MipmapMode: { None: 0 },
  TileMode: { Clamp: 0 },
  makeImageFromView: (...args: unknown[]) => mockCapture(...args),
  Skia: {
    Surface: {
      MakeOffscreen: () => ({
        getCanvas: () => ({ drawImageRectOptions: jest.fn() }),
        flush: jest.fn(),
        makeImageSnapshot: () => mockSoft,
      }),
      Make: () => null,
    },
    Paint: () => ({ setImageFilter: jest.fn() }),
    ImageFilter: { MakeBlur: () => ({}) },
    XYWHRect: () => ({}),
  },
}));

jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ isDark: false, style: 'flat', colors: { background: '#ffffff' } }),
}));

const { GlassBackdropProvider, useGlassBackdrop } = require('@/components/glass/GlassBackdrop');

let latest: GlassBackdropValue | null = null;
function Probe() {
  latest = useGlassBackdrop();
  return null;
}

function mountProvider() {
  const utils = render(
    <GlassBackdropProvider>
      <Probe />
    </GlassBackdropProvider>,
  );
  const root = utils.root.findByProps({ collapsable: false });
  return { ...utils, root };
}

async function layOut(root: ReturnType<typeof mountProvider>['root']) {
  await act(async () => {
    root.props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 800 } } });
  });
}

async function advance(ms: number) {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  (globalThis as { requestAnimationFrame: unknown }).requestAnimationFrame = (cb: (t: number) => void) =>
    setTimeout(() => cb(0), 16);
  latest = null;
  mockCapture.mockReset();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('GlassBackdropProvider', () => {
  it('hides the glass while it photographs the screen and publishes the picture with its scale', async () => {
    let hiddenDuringCapture: boolean | undefined;
    mockCapture.mockImplementation(async () => {
      hiddenDuringCapture = latest?.capturing;
      return mockImage(1200, 2400);
    });

    const { root } = mountProvider();
    expect(latest?.snapshot).toBeNull();
    await layOut(root);
    await advance(705);
    expect(latest?.capturing).toBe(true);
    await advance(500);

    expect(hiddenDuringCapture).toBe(true);
    expect(latest?.capturing).toBe(false);
    expect(latest?.snapshot).toMatchObject({ scale: 3, width: 1200, height: 2400, source: { x: 0, y: 24 } });
    expect(latest?.snapshot?.soft).toBe(mockSoft);
  });

  it('calms the bend while a finger is down and takes a fresh picture once it lifts', async () => {
    mockCapture.mockImplementation(async () => mockImage(1200, 2400));
    const { root } = mountProvider();
    await layOut(root);
    await advance(2000);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(latest?.calm.value).toBe(1);

    await act(async () => root.props.onTouchStart());
    await advance(200);
    expect(latest?.calm.value).toBeLessThan(1);

    await act(async () => root.props.onTouchEnd());
    await advance(1500);
    expect(mockCapture).toHaveBeenCalledTimes(2);
    expect(latest?.snapshot?.id).toBe(2);
  });

  it('does not photograph the screen while a finger is still on it', async () => {
    mockCapture.mockImplementation(async () => mockImage(1200, 2400));
    const { root } = mountProvider();
    await layOut(root);
    await act(async () => root.props.onTouchStart());
    await advance(5000);
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('gives up after repeated failures so the glass stays plain instead of retrying forever', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockCapture.mockRejectedValue(new Error('no view'));
    const { root } = mountProvider();
    await layOut(root);
    for (let i = 0; i < 6; i++) {
      await act(async () => root.props.onTouchEnd());
      await advance(2000);
    }
    expect(mockCapture).toHaveBeenCalledTimes(3);
    expect(latest?.snapshot).toBeNull();
    expect(latest?.capturing).toBe(false);
    warn.mockRestore();
  });
});
