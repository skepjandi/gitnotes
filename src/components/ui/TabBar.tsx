import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, View } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Surface } from './Surface';
import { GlassLens, GlassSurface, useGlassEnabled } from '../glass';
import { useTheme, useTokens } from '../../contexts/ThemeContext';
import { useResponsive } from '../../hooks/useResponsive';
import { useReducedMotion } from '../../hooks/useReducedMotion';

type IoniconName = keyof typeof Ionicons.glyphMap;

export const TAB_BAR_BASE_HEIGHT = 84;

const TAB_WIDTH = 60;
const TAB_HEIGHT = 40;

/**
 * Whether phones get the floating capsule instead of the stock bar: the styles that always had one,
 * plus every style that draws liquid glass.
 */
export function useFloatingTabBar(): boolean {
  const { style } = useTheme();
  const { isTablet } = useResponsive();
  const glassEnabled = useGlassEnabled();
  return !isTablet && (style === 'neumorphic' || style === 'neo-brutalist' || style === 'retrofuturistic' || glassEnabled);
}

export function useTabBarHeight(): number {
  const insets = useSafeAreaInsets();
  const floating = useFloatingTabBar();
  if (!floating) return 0;
  return insets.bottom + TAB_BAR_BASE_HEIGHT;
}

const TAB_ICONS: Record<string, { focused: IoniconName; outline: IoniconName; labelKey: string }> = {
  HomeTab: { focused: 'home', outline: 'home-outline', labelKey: 'tabs.home' },
  NotesTab: { focused: 'document-text', outline: 'document-text-outline', labelKey: 'tabs.notes' },
  ExploreTab: { focused: 'git-branch', outline: 'git-branch-outline', labelKey: 'tabs.explore' },
  TodosTab: { focused: 'checkbox', outline: 'checkbox-outline', labelKey: 'tabs.todos' },
  SettingsTab: { focused: 'settings', outline: 'settings-outline', labelKey: 'tabs.settings' },
};

type TabItemLook = 'glass' | 'plain' | 'outlined';

interface TabItemsProps extends BottomTabBarProps {
  look: TabItemLook;
  onTabLayout?: (key: string, x: number, width: number) => void;
}

function TabItems({ state, navigation, look, onTabLayout }: TabItemsProps) {
  const { colors } = useTokens();
  const { t } = useTranslation();

  return (
    <>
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

        const icon = (
          <Ionicons
            name={isFocused ? config.focused : config.outline}
            size={22}
            color={isFocused ? colors.accent : colors.textSecondary}
          />
        );

        return (
          <Pressable
            key={route.key}
            testID={`tab-bar.tab.press-${route.name}`}
            accessibilityRole="button"
            accessibilityState={isFocused ? { selected: true } : {}}
            accessibilityLabel={t(config.labelKey)}
            onPress={onPress}
            onLongPress={onLongPress}
            onLayout={onTabLayout ? (e: LayoutChangeEvent) => onTabLayout(route.key, e.nativeEvent.layout.x, e.nativeEvent.layout.width) : undefined}
            hitSlop={6}
          >
            {look === 'glass' ? (
              <View style={{ width: TAB_WIDTH, height: TAB_HEIGHT }} className="items-center justify-center">
                {icon}
              </View>
            ) : (
              <Surface
                elevation={look === 'plain' ? 'subtle' : 'flat'}
                radius="pill"
                inset={look === 'plain' && isFocused}
                style={{
                  width: 48,
                  height: TAB_HEIGHT,
                  backgroundColor: 'transparent',
                  ...(look === 'outlined'
                    ? {
                        borderWidth: isFocused ? 2 : 0,
                        borderColor: isFocused ? colors.accent : 'transparent',
                      }
                    : {}),
                }}
                className="items-center justify-center"
              >
                {icon}
              </Surface>
            )}
          </Pressable>
        );
      })}
    </>
  );
}

/** The capsule of liquid glass with a lens that travels under the selected tab. */
function GlassTabBar(props: BottomTabBarProps) {
  const { state } = props;
  const reducedMotion = useReducedMotion();
  const lensX = useSharedValue(0);
  const lensWidth = useSharedValue(TAB_WIDTH);
  const placed = useRef(false);
  const [row, setRow] = useState({ width: 0, height: 0 });
  const [tabs, setTabs] = useState<Record<string, { x: number; width: number }>>({});

  const onTabLayout = useCallback((key: string, x: number, width: number) => {
    setTabs((prev) => (prev[key]?.x === x && prev[key]?.width === width ? prev : { ...prev, [key]: { x, width } }));
  }, []);

  const focusedKey = state.routes[state.index]?.key;
  const focused = focusedKey ? tabs[focusedKey] : undefined;

  useEffect(() => {
    if (!focused) return;
    const target = focused.x + (focused.width - TAB_WIDTH) / 2;
    if (!placed.current || reducedMotion) {
      placed.current = true;
      lensX.value = reducedMotion ? withTiming(target, { duration: 0 }) : target;
      return;
    }
    lensX.value = withSpring(target, { mass: 0.7, damping: 17, stiffness: 230 });
  }, [focused, lensX, reducedMotion]);

  return (
    <GlassSurface variant="bar" radius="pill" style={{ paddingHorizontal: 12, paddingVertical: 8 }} pointerEvents="box-none">
      <View
        pointerEvents="box-none"
        className="flex-row items-center justify-around"
        onLayout={(e: LayoutChangeEvent) => setRow(e.nativeEvent.layout)}
      >
        <GlassLens
          x={lensX}
          width={lensWidth}
          height={TAB_HEIGHT}
          containerWidth={row.width}
          containerHeight={row.height}
        />
        <TabItems {...props} look="glass" onTabLayout={onTabLayout} />
      </View>
    </GlassSurface>
  );
}

export function TabBar(props: BottomTabBarProps) {
  const { navigation } = props;
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTokens();
  const { style: themeStyle } = useTheme();
  const glassEnabled = useGlassEnabled();

  const parentState = navigation?.getParent?.()?.getState();
  const parentRouteName = parentState?.routes?.[parentState.index]?.name;
  if (parentRouteName === 'Paywall') return null;

  const isNeoBrutalist = themeStyle === 'neo-brutalist';
  const isRetrofuturistic = themeStyle === 'retrofuturistic';

  const capsuleClass = 'flex-row items-center justify-around py-2 px-3 rounded-full overflow-hidden';

  let capsule: React.ReactNode;
  if (isNeoBrutalist) {
    capsule = (
      <View
        className={capsuleClass}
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
        <TabItems {...props} look="outlined" />
      </View>
    );
  } else if (isRetrofuturistic) {
    capsule = (
      <View
        className={capsuleClass}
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
        <TabItems {...props} look="outlined" />
      </View>
    );
  } else if (glassEnabled) {
    capsule = <GlassTabBar {...props} />;
  } else {
    capsule = (
      <GlassSurface variant="bar" radius="pill" style={{ paddingHorizontal: 12, paddingVertical: 8 }} pointerEvents="box-none">
        <View pointerEvents="box-none" className="flex-row items-center justify-around">
          <TabItems {...props} look="plain" />
        </View>
      </GlassSurface>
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
      {capsule}
    </View>
  );
}
