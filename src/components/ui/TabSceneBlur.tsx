import { createContext, createRef, ReactNode, RefObject, useContext, useRef } from 'react';
import { Platform, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { useTokens } from '../../contexts/ThemeContext';

type SceneTargets = Map<string, RefObject<View | null>>;

const SceneTargetsContext = createContext<SceneTargets | null>(null);

/**
 * The floating tab bar sits beside the tab scenes, so it blurs the focused scene
 * rather than a screen's own list. Each scene registers a blur target under its
 * route key; the bar looks up the focused one. A scene's header blurs the screen's
 * list through a different target, which is fine: only a view inside its *own*
 * target crashes.
 */
export function TabSceneBlurProvider({ children }: { children: ReactNode }) {
  const targets = useRef<SceneTargets>(new Map()).current;
  if (Platform.OS !== 'android') return <>{children}</>;
  return <SceneTargetsContext.Provider value={targets}>{children}</SceneTargetsContext.Provider>;
}

function sceneRef(targets: SceneTargets, routeKey: string): RefObject<View | null> {
  let ref = targets.get(routeKey);
  if (!ref) {
    ref = createRef<View | null>() as RefObject<View | null>;
    targets.set(routeKey, ref);
  }
  return ref;
}

export function TabSceneBlurTarget({ routeKey, children }: { routeKey: string; children: ReactNode }) {
  const targets = useContext(SceneTargetsContext);
  const { colors } = useTokens();
  if (!targets) return <>{children}</>;
  const ref = sceneRef(targets, routeKey);
  return (
    <BlurTargetView ref={ref} style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>{children}</View>
    </BlurTargetView>
  );
}

export function useSceneBlurTarget(routeKey: string | undefined): RefObject<View | null> | null {
  const targets = useContext(SceneTargetsContext);
  if (!targets || !routeKey) return null;
  return sceneRef(targets, routeKey);
}
