/**
 * Test mock for @shopify/react-native-skia.
 *
 * Skia is a JSI-backed native module whose install path throws when the
 * `RNSkiaModule` TurboModule is not registered (jest's node environment has no
 * native binary). The component layer we actually exercise in these tests only
 * cares about Skia's React component surface, so we map every renderable to a
 * plain View and stub the rest with harmless no-ops.
 */
import type * as React from 'react';
const { View } = require('react-native');

const passthrough = (name: string) => {
  const Component = ({ children, ...rest }: { children?: React.ReactNode }) =>
    require('react').createElement(View, rest, children);
  Component.displayName = name;
  return Component;
};

module.exports = {
  __esModule: true,
  Canvas: passthrough('Canvas'),
  Group: passthrough('Group'),
  Rect: passthrough('Rect'),
  RoundedRect: passthrough('RoundedRect'),
  Oval: passthrough('Oval'),
  Path: passthrough('Path'),
  Fill: passthrough('Fill'),
  Shader: passthrough('Shader'),
  ImageShader: passthrough('ImageShader'),
  ColorShader: passthrough('ColorShader'),
  BlurMask: passthrough('BlurMask'),
  Image: passthrough('Image'),
  Text: passthrough('Text'),
  matchFont: () => null,
  rect: () => ({}),
  rrect: () => ({}),
  FilterMode: { Nearest: 0, Linear: 1 },
  MipmapMode: { None: 0, Nearest: 1, Linear: 2 },
  TileMode: { Clamp: 0, Repeat: 1, Mirror: 2, Decal: 3 },
  makeImageFromView: () => Promise.resolve(null),
  Skia: {
    Path: {
      Make: () => ({
        moveTo: () => undefined,
        lineTo: () => undefined,
        close: () => undefined,
        build: () => ({}),
        rewind: () => undefined,
        setIsVolatile: () => undefined,
      }),
      Circle: () => ({}),
      Rect: () => ({}),
      Oval: () => ({}),
      RRect: () => ({}),
    },
    PathBuilder: {
      Make: () => {
        const builder = {
          _path: {
            moveTo: () => undefined,
            lineTo: () => undefined,
            close: () => undefined,
          },
          moveTo: function(_x: number, _y: number) { return builder; },
          lineTo: function(_x: number, _y: number) { return builder; },
          close: function() { return builder; },
          arcToOval: function(_oval: object, _startAngle: number, _sweepAngle: number, _forceMoveTo: boolean) { return builder; },
          reset: function() { return builder; },
          build: function() { return ({}); },
        };
        return builder;
      },
    },
    XYWHRect: () => ({}),
    RRect: () => ({}),
    Font: { Make: () => null },
    Data: { fromBase64: () => ({}) },
    Image: { MakeImageFromEncoded: () => null },
    RuntimeEffect: { Make: () => null },
  },
  useFont: () => null,
  useTypeface: () => null,
  useValue: () => ({ current: 0 }),
  default: passthrough('Canvas'),
};
