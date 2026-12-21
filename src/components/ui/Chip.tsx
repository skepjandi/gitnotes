import React, { ReactNode } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, ViewStyle } from 'react-native';
import { Surface } from './Surface';
import { useTheme, useTokens } from '../../contexts/ThemeContext';

const ACTIVE_BORDER_WIDTH = 1.5;

export interface ChipProps {
  label?: string;
  active?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  leading?: ReactNode;
  trailing?: ReactNode;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  testID?: string;
}

export function Chip(props: ChipProps) {
  const { label, active = false, onPress, onLongPress, leading, trailing, style, children, testID } = props;
  const { style: themeStyle } = useTheme();
  const { colors, spacing, type } = useTokens();
  const activeFill = /^#[0-9a-f]{6}$/i.test(colors.accent) ? `${colors.accent}1F` : colors.surfaceSecondary;
  const flatStyle: ViewStyle | undefined =
    themeStyle === 'flat'
      ? {
          backgroundColor: active ? activeFill : 'transparent',
          borderWidth: active ? ACTIVE_BORDER_WIDTH : StyleSheet.hairlineWidth,
          borderColor: active ? colors.accent : colors.border,
        }
      : undefined;

  const surface = (
    <Surface
      elevation="subtle"
      radius="pill"
      inset={active}
      style={[
        {
          paddingHorizontal: spacing[3],
          paddingVertical: spacing[1] + 2,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing[1],
        },
        flatStyle,
        style,
      ]}
    >
      {leading}
      {label !== undefined && (
        <Text
          style={{
            color: colors.text,
            fontSize: type.sm,
            fontWeight: active ? '600' : '500',
          }}
        >
          {label}
        </Text>
      )}
      {children}
      {trailing}
    </Surface>
  );

  if (!onPress && !onLongPress) return surface;

  return (
    <Pressable onPress={onPress} onLongPress={onLongPress} testID={testID}>
      {surface}
    </Pressable>
  );
}
