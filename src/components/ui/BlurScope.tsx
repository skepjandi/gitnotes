import { createContext, ReactNode, RefObject, useContext, useRef } from 'react';
import { Platform, StyleProp, View, ViewStyle } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { useTokens } from '../../contexts/ThemeContext';

type BlurTargetRef = RefObject<View | null>;

const BlurTargetContext = createContext<BlurTargetRef | null>(null);

/**
 * Android cannot blur what is behind a view on its own: `expo-blur` renders a
 * `BlurView` from the content of a `BlurTargetView`, and the `BlurView` must be
 * a sibling of that target, never a descendant (a view drawing itself into its
 * own blur source crashes the renderer). A screen therefore wraps its scrolling
 * content in `<BlurSource>` and places `ScreenHeader` next to it inside a
 * `<BlurScope>`; the header picks the target up through `useBlurTarget()`.
 * iOS and web blur natively, so both components are transparent there.
 */
export function BlurScope({ children }: { children: ReactNode }) {
  const targetRef = useRef<View | null>(null);
  if (Platform.OS !== 'android') return <>{children}</>;
  return <BlurTargetContext.Provider value={targetRef}>{children}</BlurTargetContext.Provider>;
}

export interface BlurSourceProps {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

export function BlurSource({ style, children }: BlurSourceProps) {
  const targetRef = useContext(BlurTargetContext);
  const { colors } = useTokens();
  if (!targetRef) return <View style={style}>{children}</View>;
  // The blur samples only what the target's children draw, so an unpainted target
  // would blur the window behind the app. Paint the page background inside it.
  return (
    <BlurTargetView ref={targetRef} style={style}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>
    </BlurTargetView>
  );
}

/** The ref of the enclosing `BlurScope`'s source, or `null` where blur is native or unavailable. */
export function useBlurTarget(): BlurTargetRef | null {
  return useContext(BlurTargetContext);
}
