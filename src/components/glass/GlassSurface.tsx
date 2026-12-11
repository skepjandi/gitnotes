import { useCallback, useMemo, useState, type ReactNode } from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import {
  BlurMask,
  Canvas,
  ColorShader,
  FilterMode,
  Group,
  ImageShader,
  MipmapMode,
  rect,
  rrect,
  RoundedRect,
  Shader,
  Skia,
  type SkRuntimeEffect,
} from '@shopify/react-native-skia';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '../../contexts/ThemeContext';
import { glassOriginInSnapshot, overlapsSnapshot, resolveRadius } from './backdropGeometry';
import { useGlassBackdrop } from './GlassBackdrop';
import { GLASS_SKSL } from './glassShader';
import {
  buildGlassUniforms,
  hexToRgb,
  resolveGlassOptics,
  type GlassOptics,
  type GlassVariant,
} from './glassOptics';
import { useGlassEnabled } from './useGlassEnabled';
import { useWindowOrigin } from './useWindowOrigin';

let cachedEffect: SkRuntimeEffect | null | undefined;

/** The compiled lens shader, or `null` if this device's Skia refuses it (the surface then stays plain). */
export function getGlassEffect(): SkRuntimeEffect | null {
  if (cachedEffect === undefined) {
    try {
      cachedEffect = Skia.RuntimeEffect.Make(GLASS_SKSL);
    } catch {
      cachedEffect = null;
    }
  }
  return cachedEffect;
}

/** Without a picture to bend the body is a tint: heavier where no native blur sits beneath it. */
const NO_BACKDROP_ALPHA = Platform.OS === 'ios' ? 0.5 : 0.82;
const LINEAR = { filter: FilterMode.Linear, mipmap: MipmapMode.None };

export interface GlassSurfaceProps extends Omit<ViewProps, 'style' | 'children'> {
  variant?: GlassVariant;
  /** Corner radius in dp, or `pill`. */
  radius?: number | 'pill';
  optics?: Partial<GlassOptics>;
  /** Tint colour of the glass (hex); defaults to white in light themes and a dark grey in dark ones. */
  tint?: string;
  /** 0–1, lights the glass from its middle as a press does. */
  press?: SharedValue<number>;
  /** Cuts the children to the glass's rounded corners (for content that reaches the edges, such as lists). */
  clipChildren?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

interface Size {
  width: number;
  height: number;
}

/**
 * A body of liquid glass. Its children sit on top of it; the glass is drawn behind them in a
 * Skia canvas that reaches a few dp past the box for the shadow, and never takes a touch.
 * Where glass is switched off or Skia cannot compile the lens it is the plain translucent
 * surface the app used before.
 */
export function GlassSurface(props: GlassSurfaceProps) {
  const { variant = 'bar', radius = 'pill', optics: overrides, tint, press, clipChildren, style, children, ...viewProps } = props;
  const enabled = useGlassEnabled();
  const effect = enabled ? getGlassEffect() : null;
  const backdrop = useGlassBackdrop();
  const { isDark, colors } = useTheme();
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const snapshot = backdrop?.snapshot ?? null;
  const { ref, origin: windowOrigin, measure } = useWindowOrigin(snapshot?.id);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      const { width, height } = event.nativeEvent.layout;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
      measure();
    },
    [measure],
  );

  const resolved = useMemo(() => resolveGlassOptics(variant, isDark, overrides), [variant, isDark, overrides]);
  const cornerRadius = resolveRadius(radius, size.width || 1, size.height || 1);
  const measured = size.width > 0 && size.height > 0;
  const drawn = effect !== null && measured;

  const origin = useMemo(() => {
    if (!snapshot || !windowOrigin) return null;
    const next = glassOriginInSnapshot(windowOrigin, snapshot.source, snapshot.scale);
    return overlapsSnapshot(next, size, snapshot.scale, snapshot) ? next : null;
  }, [snapshot, windowOrigin, size]);
  const hasBackdrop = origin !== null && snapshot !== null;

  const fallbackCalm = useSharedValue(1);
  const fallbackPress = useSharedValue(0);
  const calm = backdrop?.calm ?? fallbackCalm;
  const pressValue = press ?? fallbackPress;

  const staticUniforms = useMemo(
    () =>
      buildGlassUniforms({
        width: size.width,
        height: size.height,
        radius: cornerRadius,
        origin: origin ?? [0, 0],
        scale: snapshot?.scale ?? 1,
        softScale: snapshot?.softScale ?? 1,
        hasBackdrop,
        optics: hasBackdrop ? resolved : { ...resolved, tintAlpha: Math.max(resolved.tintAlpha, NO_BACKDROP_ALPHA) },
        isDark,
        surface: hexToRgb(colors.background),
        refraction: 1,
        press: 0,
        pressAt: [size.width / 2, size.height / 2],
        tint: tint ? hexToRgb(tint) : undefined,
      }),
    [size, cornerRadius, origin, snapshot, hasBackdrop, resolved, isDark, colors.background, tint],
  );

  const uniforms = useDerivedValue(() => ({
    ...staticUniforms,
    uRefract: calm.value,
    uPress: pressValue.value,
  }));

  const hidden = backdrop?.capturing === true;
  const pad = Math.ceil(resolved.shadowBlur + Math.abs(resolved.shadowOffset));
  const clip = useMemo(
    () => rrect(rect(0, 0, size.width, size.height), cornerRadius, cornerRadius),
    [size, cornerRadius],
  );

  return (
    <View
      {...viewProps}
      ref={ref}
      collapsable={false}
      onLayout={onLayout}
      style={[style, { borderRadius: cornerRadius }]}
    >
      <View
        pointerEvents="none"
        collapsable={false}
        style={[StyleSheet.absoluteFill, { opacity: hidden ? 0 : 1 }]}
      >
        {!hasBackdrop && (
          <GlassPlate radius={cornerRadius} isDark={isDark} surface={colors.surface} border={colors.border} />
        )}
        {drawn && effect && (
          <Canvas
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -pad,
              top: -pad,
              width: size.width + pad * 2,
              height: size.height + pad * 2,
            }}
          >
            <Group transform={[{ translateX: pad }, { translateY: pad }]}>
              <Group clip={clip} invertClip>
                <RoundedRect
                  x={0}
                  y={resolved.shadowOffset}
                  width={size.width}
                  height={size.height}
                  r={cornerRadius}
                  color={`rgba(0,0,0,${resolved.shadowOpacity})`}
                >
                  <BlurMask blur={resolved.shadowBlur / 2} style="normal" />
                </RoundedRect>
              </Group>
              <RoundedRect x={0} y={0} width={size.width} height={size.height} r={cornerRadius}>
                <Shader source={effect} uniforms={uniforms}>
                  {hasBackdrop && snapshot ? (
                    <ImageShader image={snapshot.sharp} fit="none" tx="clamp" ty="clamp" sampling={LINEAR} />
                  ) : (
                    <ColorShader color="transparent" />
                  )}
                  {hasBackdrop && snapshot ? (
                    <ImageShader image={snapshot.soft} fit="none" tx="clamp" ty="clamp" sampling={LINEAR} />
                  ) : (
                    <ColorShader color="transparent" />
                  )}
                </Shader>
              </RoundedRect>
            </Group>
          </Canvas>
        )}
      </View>
      {clipChildren ? (
        <View style={{ flexGrow: 1, flexShrink: 1, borderRadius: cornerRadius, overflow: 'hidden' }}>{children}</View>
      ) : (
        children
      )}
    </View>
  );
}

interface GlassPlateProps {
  radius: number;
  isDark: boolean;
  surface: string;
  border: string;
}

/** The plain surface behind the lens (and in its place): native blur on iOS, a solid surface on Android. */
function GlassPlate({ radius, isDark, surface, border }: GlassPlateProps) {
  if (Platform.OS === 'ios') {
    return (
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        <BlurView intensity={60} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      </View>
    );
  }
  return (
    <View
      style={[
        StyleSheet.absoluteFill,
        { borderRadius: radius, backgroundColor: surface, borderWidth: StyleSheet.hairlineWidth, borderColor: border },
      ]}
    />
  );
}
