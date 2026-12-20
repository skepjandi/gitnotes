import { ReactNode, RefObject } from 'react';
import { LayoutChangeEvent, Platform, StyleProp, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme, useTokens } from '../../contexts/ThemeContext';
import { useBlurTarget } from './BlurScope';

const ANDROID_BLUR_MIN_SDK = 31;
const ANDROID_FALLBACK_OPACITY = 0.94;

export interface GlassBarProps {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
  testID?: string;
  intensity?: number;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
  onLayout?: (event: LayoutChangeEvent) => void;
  /** Overrides the target found through `BlurScope`; the tab bar blurs a scene it sits beside. */
  blurTarget?: RefObject<View | null> | null;
}

function translucent(color: string, opacity: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channel = Math.round(opacity * 255).toString(16).padStart(2, '0');
  return `${color}${channel}`;
}

export function canBlurBackdrop(target: unknown): boolean {
  if (Platform.OS !== 'android') return true;
  return Boolean(target) && Number(Platform.Version) >= ANDROID_BLUR_MIN_SDK;
}

/**
 * Frosted bar for headers and the floating tab bar. iOS and web blur the backdrop
 * natively. Android blurs it when there is a `BlurTargetView` to read from (API 31+);
 * otherwise it draws a near-opaque tint of the surface colour, which keeps text
 * readable instead of letting list content show through unblurred.
 */
export function GlassBar(props: GlassBarProps) {
  const { children, style, className, testID, intensity = 60, pointerEvents, onLayout, blurTarget } = props;
  const { isDark } = useTheme();
  const { colors } = useTokens();
  const scopeTarget = useBlurTarget();
  const target = blurTarget === undefined ? scopeTarget : blurTarget;

  if (!canBlurBackdrop(target)) {
    return (
      <View
        pointerEvents={pointerEvents}
        testID={testID}
        onLayout={onLayout}
        className={className}
        style={[style, { backgroundColor: translucent(colors.surface, ANDROID_FALLBACK_OPACITY) }]}
      >
        {children}
      </View>
    );
  }

  return (
    <BlurView
      pointerEvents={pointerEvents}
      testID={testID}
      onLayout={onLayout}
      className={className}
      style={style}
      intensity={intensity}
      tint={isDark ? 'dark' : 'light'}
      blurTarget={Platform.OS === 'android' ? (target ?? undefined) : undefined}
      blurMethod="dimezisBlurViewSdk31Plus"
    >
      {children}
    </BlurView>
  );
}
