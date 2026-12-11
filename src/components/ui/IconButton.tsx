import React, { ReactNode, useCallback, useState } from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Surface } from './Surface';
import { GlassSurface } from '../glass';
import { useTokens } from '../../contexts/ThemeContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export type IconButtonSize = 'sm' | 'md' | 'lg';

const SIZE_MAP: Record<IconButtonSize, number> = { sm: 36, md: 44, lg: 56 };

export interface IconButtonProps {
  onPress?: () => void;
  onLongPress?: () => void;
  size?: IconButtonSize;
  disabled?: boolean;
  active?: boolean;
  /** `glass` draws the button as a small lens of liquid glass; it falls back to `default` where glass is off. */
  variant?: 'default' | 'primary' | 'ghost' | 'glass';
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  children: ReactNode;
}

export function IconButton(props: IconButtonProps) {
  const {
    onPress,
    onLongPress,
    size = 'md',
    disabled = false,
    active = false,
    variant = 'default',
    style,
    testID,
    accessibilityLabel,
    children,
  } = props;
  const { spacing } = useTokens();
  const dim = SIZE_MAP[size];
  const [isPressed, setIsPressed] = useState(false);
  const reducedMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const glow = useSharedValue(0);

  const handlePressIn = useCallback(() => {
    if (!reducedMotion) {
      scale.value = withSpring(0.94, { mass: 0.4, damping: 14, stiffness: 240 });
    }
    glow.value = withTiming(1, { duration: 120 });
    setIsPressed(true);
    if (variant !== 'ghost') {
      Haptics.selectionAsync().catch(() => undefined);
    }
  }, [scale, glow, variant, reducedMotion]);

  const handlePressOut = useCallback(() => {
    if (!reducedMotion) {
      scale.value = withSpring(1, { mass: 0.4, damping: 14, stiffness: 240 });
    }
    glow.value = withTiming(0, { duration: 220 });
    setIsPressed(false);
  }, [scale, glow, reducedMotion]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  if (variant === 'ghost') {
    return (
      <Animated.View accessibilityRole="button" style={[{ opacity: disabled ? 0.5 : 1 }, animatedStyle]}>
        <Pressable
          testID={testID}
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          onPress={disabled ? undefined : onPress}
          onLongPress={disabled ? undefined : onLongPress}
          onPressIn={disabled ? undefined : handlePressIn}
          onPressOut={disabled ? undefined : handlePressOut}
          disabled={disabled}
          hitSlop={4}
          style={[
            {
              width: dim,
              height: dim,
            },
            style,
          ]}
          className="items-center justify-center"
        >
          {children}
        </Pressable>
      </Animated.View>
    );
  }

  const inset = isPressed || active;
  const elevation = variant === 'primary' ? 'raised' : 'raised';

  return (
    <Animated.View style={[{ opacity: disabled ? 0.5 : 1 }, animatedStyle]}>
      <Pressable
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        onPress={disabled ? undefined : onPress}
        onLongPress={disabled ? undefined : onLongPress}
        onPressIn={disabled ? undefined : handlePressIn}
        onPressOut={disabled ? undefined : handlePressOut}
        disabled={disabled}
      >
        {variant === 'glass' ? (
          <GlassSurface
            variant="chip"
            radius="pill"
            press={glow}
            style={[{ width: dim, height: dim }, style]}
            className="items-center justify-center"
          >
            {children}
          </GlassSurface>
        ) : (
          <Surface
            elevation={elevation}
            radius="pill"
            inset={inset}
            style={[
              {
                width: dim,
                height: dim,
                padding: spacing[2],
              },
              style,
            ]}
            className="items-center justify-center"
          >
            {children}
          </Surface>
        )}
      </Pressable>
    </Animated.View>
  );
}
