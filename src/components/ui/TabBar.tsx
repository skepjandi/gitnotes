import React, { ReactNode, RefObject } from 'react';
import { Platform, Pressable, StyleProp, View, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Surface } from './Surface';
import { useTheme, useTokens } from '../../contexts/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import { glassEdgeColor } from '../../theme/elevation';
import { GlassBar } from './GlassBar';
import { useSceneBlurTarget } from './TabSceneBlur';

type IoniconName = keyof typeof Ionicons.glyphMap;

export const TAB_BAR_BASE_HEIGHT = 84;

const TAB_PILL_CLASS = 'flex-row items-center justify-around py-2 px-3 rounded-full overflow-hidden';

interface TabPillProps {
  solid: boolean;
  sceneTarget: RefObject<View | null> | null;
  style: StyleProp<ViewStyle>;
  children: ReactNode;
}

function TabPill({ solid, sceneTarget, style, children }: TabPillProps) {
  if (solid) {
    return (
      <View className={TAB_PILL_CLASS} style={style}>
        {children}
      </View>
    );
  }
  return (
    <GlassBar blurTarget={sceneTarget} className={TAB_PILL_CLASS} style={style}>
      {children}
    </GlassBar>
  );
}

export function useTabBarHeight(): number {
  const insets = useSafeAreaInsets();
  const { style } = useTheme();
  const { isTablet } = useResponsive();
  const useFloatingBar = !isTablet && (style === 'neumorphic' || style === 'neo-brutalist' || style === 'retrofuturistic');
  if (!useFloatingBar) return 0;
  return insets.bottom + TAB_BAR_BASE_HEIGHT;
}

const TAB_ICONS: Record<string, { focused: IoniconName; outline: IoniconName; labelKey: string }> = {
  HomeTab: { focused: 'home', outline: 'home-outline', labelKey: 'tabs.home' },
  NotesTab: { focused: 'document-text', outline: 'document-text-outline', labelKey: 'tabs.notes' },
  ExploreTab: { focused: 'git-branch', outline: 'git-branch-outline', labelKey: 'tabs.explore' },
  TodosTab: { focused: 'checkbox', outline: 'checkbox-outline', labelKey: 'tabs.todos' },
  SettingsTab: { focused: 'settings', outline: 'settings-outline', labelKey: 'tabs.settings' },
};

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTokens();
  const { isDark, style: themeStyle } = useTheme();
  const { t } = useTranslation();
  const sceneTarget = useSceneBlurTarget(state.routes[state.index]?.key);

  const parentState = navigation?.getParent?.()?.getState();
  const parentRouteName = parentState?.routes?.[parentState.index]?.name;
  if (parentRouteName === 'Paywall') return null;

  if (Platform.OS === 'android') {
    const isRetrofuturistic = themeStyle === 'retrofuturistic';
    const isNeoBrutalist = themeStyle === 'neo-brutalist';

    return (
      <View
        pointerEvents="box-none"
        className="absolute left-0 right-0 bottom-0"
        style={{
          paddingHorizontal: spacing[6],
          paddingBottom: insets.bottom + spacing[3],
          paddingTop: spacing[4],
          backgroundColor: 'transparent',
          zIndex: 10000,
        }}
      >
        <TabPill
          solid={isRetrofuturistic || isNeoBrutalist}
          sceneTarget={sceneTarget}
          style={
            isRetrofuturistic
              ? {
                  backgroundColor: colors.surface,
                  borderWidth: 1.5,
                  borderColor: colors.border,
                  elevation: 0,
                }
              : isNeoBrutalist
              ? {
                  backgroundColor: colors.surface,
                  borderWidth: 2,
                  borderColor: colors.border,
                  elevation: 0,
                }
              : {
                  borderWidth: 1,
                  borderColor: glassEdgeColor(isDark),
                }
          }
        >
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const config = TAB_ICONS[route.name];
            if (!config) return null;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <Pressable
                key={route.key}
                testID={`tab-bar.tab.press-${route.name}`}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={t(config.labelKey)}
                onPress={onPress}
                onLongPress={onLongPress}
                hitSlop={6}
              >
                <Surface
                  elevation="flat"
                  radius="pill"
                  inset={false}
                  style={{
                    width: 48,
                    height: 40,
                    backgroundColor: 'transparent',
                    ...(isRetrofuturistic
                      ? {
                          borderWidth: isFocused ? 2 : 0,
                          borderColor: isFocused ? colors.accent : 'transparent',
                        }
                      : {}),
                  }}
                  className="items-center justify-center"
                >
                  <Ionicons
                    name={isFocused ? config.focused : config.outline}
                    size={22}
                    color={isFocused ? colors.accent : colors.textSecondary}
                  />
                </Surface>
              </Pressable>
            );
          })}
        </TabPill>
      </View>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 bottom-0"
      style={{
        paddingHorizontal: spacing[6],
        paddingBottom: insets.bottom + spacing[3],
        paddingTop: spacing[4],
        backgroundColor: 'transparent',
        zIndex: 10000,
      }}
    >
      {themeStyle === 'neo-brutalist' ? (
        <View
          className="flex-row items-center justify-around py-2 px-3 rounded-full overflow-hidden"
          style={{
            backgroundColor: colors.surface,
            borderWidth: 2,
            borderColor: colors.border,
            shadowColor: colors.shadow,
            shadowOffset: { width: 3, height: 3 },
            shadowOpacity: 1,
            shadowRadius: 0,
          }}
        >
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const config = TAB_ICONS[route.name];
            if (!config) return null;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <Pressable
                key={route.key}
                testID={`tab-bar.tab.press-${route.name}`}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={t(config.labelKey)}
                onPress={onPress}
                onLongPress={onLongPress}
                hitSlop={6}
              >
                <Surface
                  elevation="flat"
                  radius="pill"
                  style={{
                    width: 48,
                    height: 40,
                    backgroundColor: 'transparent',
                    borderWidth: isFocused ? 2 : 0,
                    borderColor: isFocused ? colors.accent : 'transparent',
                  }}
                  className="items-center justify-center"
                >
                  <Ionicons
                    name={isFocused ? config.focused : config.outline}
                    size={22}
                    color={isFocused ? colors.accent : colors.textSecondary}
                  />
                </Surface>
              </Pressable>
            );
          })}
        </View>
      ) : themeStyle === 'retrofuturistic' ? (
        <View
          className="flex-row items-center justify-around py-2 px-3 rounded-full overflow-hidden"
          style={{
            backgroundColor: colors.surface,
            borderWidth: 1.5,
            borderColor: colors.border,
            shadowColor: colors.accent,
            shadowOffset: { width: 0, height: 0 },
            shadowOpacity: 0.9,
            shadowRadius: 8,
          }}
        >
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const config = TAB_ICONS[route.name];
            if (!config) return null;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <Pressable
                key={route.key}
                testID={`tab-bar.tab.press-${route.name}`}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={t(config.labelKey)}
                onPress={onPress}
                onLongPress={onLongPress}
                hitSlop={6}
              >
                <Surface
                  elevation="flat"
                  radius="pill"
                  style={{
                    width: 48,
                    height: 40,
                    backgroundColor: 'transparent',
                    borderWidth: isFocused ? 2 : 0,
                    borderColor: isFocused ? colors.accent : 'transparent',
                  }}
                  className="items-center justify-center"
                >
                  <Ionicons
                    name={isFocused ? config.focused : config.outline}
                    size={22}
                    color={isFocused ? colors.accent : colors.textSecondary}
                  />
                </Surface>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <BlurView
          intensity={60}
          tint={isDark ? 'dark' : 'light'}
          pointerEvents="box-none"
          className="flex-row items-center justify-around py-2 px-3 rounded-full overflow-hidden"
        >
          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const config = TAB_ICONS[route.name];
            if (!config) return null;

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name as never);
              }
            };

            const onLongPress = () => {
              navigation.emit({ type: 'tabLongPress', target: route.key });
            };

            return (
              <Pressable
                key={route.key}
                testID={`tab-bar.tab.press-${route.name}`}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={t(config.labelKey)}
                onPress={onPress}
                onLongPress={onLongPress}
                hitSlop={6}
              >
                <Surface
                  elevation="subtle"
                  radius="pill"
                  inset={isFocused}
                  style={{
                    width: 48,
                    height: 40,
                    backgroundColor: 'transparent',
                  }}
                  className="items-center justify-center"
                >
                  <Ionicons
                    name={isFocused ? config.focused : config.outline}
                    size={22}
                    color={isFocused ? colors.accent : colors.textSecondary}
                  />
                </Surface>
              </Pressable>
            );
          })}
        </BlurView>
      )}
    </View>
  );
}
