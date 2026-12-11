import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  Canvas,
  ColorShader,
  FilterMode,
  Group,
  ImageShader,
  MipmapMode,
  RoundedRect,
  Shader,
} from '@shopify/react-native-skia';
import { useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '../../contexts/ThemeContext';
import { glassOriginInSnapshot } from './backdropGeometry';
import { useGlassBackdrop } from './GlassBackdrop';
import { getGlassEffect } from './GlassSurface';
import { buildGlassUniforms, hexToRgb, resolveGlassOptics, type GlassOptics } from './glassOptics';
import { useGlassEnabled } from './useGlassEnabled';
import { useWindowOrigin } from './useWindowOrigin';

const LINEAR = { filter: FilterMode.Linear, mipmap: MipmapMode.None };
/** A lens with nothing to bend is a pale tint with a rim; a touch heavier on Android, which has no blur. */
const NO_BACKDROP_ALPHA = Platform.OS === 'ios' ? 0.22 : 0.3;

export interface GlassLensProps {
  /** Left edge of the lens inside the container, in dp. Drive it with a spring to make it travel. */
  x: SharedValue<number>;
  /** Width of the lens; a shared value so the lens can stretch while it travels. */
  width: SharedValue<number>;
  height: number;
  containerWidth: number;
  containerHeight: number;
  /** Top of the lens inside the container. */
  y?: number;
  /** 0–1, lights the lens as a press does. */
  press?: SharedValue<number>;
  optics?: Partial<GlassOptics>;
  tint?: string;
}

/**
 * The glass pill that travels under a selection (the kit's GlassLens). It is a canvas the size of
 * its container with the lens drawn at `x`, so that it bends the part of the backdrop it is over
 * while it moves, with no layout or React work per frame.
 */
export function GlassLens(props: GlassLensProps) {
  const { x, width, height, containerWidth, containerHeight, y = 0, press, optics: overrides, tint } = props;
  const enabled = useGlassEnabled();
  const effect = enabled ? getGlassEffect() : null;
  const backdrop = useGlassBackdrop();
  const { isDark, colors } = useTheme();
  const snapshot = backdrop?.snapshot ?? null;
  const { ref, origin: windowOrigin } = useWindowOrigin(snapshot?.id);

  const resolved = useMemo(() => resolveGlassOptics('lens', isDark, overrides), [isDark, overrides]);
  const base = useMemo(() => {
    if (!snapshot || !windowOrigin) return null;
    return glassOriginInSnapshot(windowOrigin, snapshot.source, snapshot.scale);
  }, [snapshot, windowOrigin]);
  const hasBackdrop = base !== null && snapshot !== null;
  const scale = snapshot?.scale ?? 1;

  const fallbackCalm = useSharedValue(1);
  const fallbackPress = useSharedValue(0);
  const calm = backdrop?.calm ?? fallbackCalm;
  const pressValue = press ?? fallbackPress;

  const staticUniforms = useMemo(
    () =>
      buildGlassUniforms({
        width: 1,
        height,
        radius: height / 2,
        origin: base ?? [0, 0],
        scale,
        softScale: snapshot?.softScale ?? 1,
        hasBackdrop,
        optics: hasBackdrop ? resolved : { ...resolved, tintAlpha: Math.max(resolved.tintAlpha, NO_BACKDROP_ALPHA) },
        isDark,
        surface: hexToRgb(colors.background),
        refraction: 1,
        press: 0,
        pressAt: [0, height / 2],
        tint: tint ? hexToRgb(tint) : undefined,
      }),
    [height, base, scale, snapshot, hasBackdrop, resolved, isDark, colors.background, tint],
  );

  const uniforms = useDerivedValue(() => {
    const w = width.value;
    const lensOrigin = base ?? [0, 0];
    return {
      ...staticUniforms,
      uSize: [w, height],
      uRadius: Math.min(height, w) / 2,
      uOrigin: [lensOrigin[0] + x.value * scale, lensOrigin[1] + y * scale],
      uRefract: calm.value,
      uPress: pressValue.value,
      uPressAt: [w / 2, height / 2],
    };
  });
  const transform = useDerivedValue(() => [{ translateX: x.value }, { translateY: y }]);
  const lensWidth = useDerivedValue(() => width.value);
  const lensRadius = useDerivedValue(() => Math.min(height, width.value) / 2);

  const hidden = backdrop?.capturing === true;

  return (
    <View
      ref={ref}
      collapsable={false}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { opacity: hidden ? 0 : 1 }]}
    >
      {effect && containerWidth > 0 && containerHeight > 0 && (
        <Canvas style={{ width: containerWidth, height: containerHeight }} pointerEvents="none">
          <Group transform={transform}>
            <RoundedRect x={0} y={0} width={lensWidth} height={height} r={lensRadius}>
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
  );
}
