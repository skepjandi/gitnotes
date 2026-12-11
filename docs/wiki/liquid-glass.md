# Liquid Glass UI

Floating chrome (tab bar, screen headers, sheets and dialogs, the HUD cards of the saving and sync overlays, glass icon buttons) is drawn as refracting glass, the same on iOS and Android. This is the mobile port of the optics of [bilalgursen/liquid-glass](https://github.com/bilalgursen/liquid-glass) (MIT), a WebGL2 React kit; its engine cannot run in React Native, so the lens is a Skia runtime shader (SkSL) over a snapshot of the screen.

## What the glass does

For every pixel of a surface the shader (`src/components/glass/glassShader.ts`):

1. measures the distance to the rounded-rectangle edge,
2. **bends the backdrop** towards the centre across a convex bezel (`uBezel`, `uPull`), strongest at the rim and zero in the middle,
3. reads the red, green and blue channels slightly apart along the bend (**dispersion**),
4. mixes the bent picture into a blurred copy of itself (**frost**), saturates it and lays the tint over it,
5. lights it from the top left: rim light, fresnel, inner shading and a soft top sheen come from a height field of the bevel,
6. optionally flares from the middle while pressed (`press`).

The numbers per look (`bar`, `pane`, `chip`, `lens`, light and dark) live in `src/components/glass/glassOptics.ts`. They are tuned against the kit; do not change them casually.

## Where the backdrop comes from

React Native cannot read what native views draw behind a view, so `GlassBackdropProvider` (mounted in `App.tsx` around the navigator) photographs its own view with Skia's `makeImageFromView`, builds a quarter-resolution blurred copy, and publishes both as a `GlassSnapshot`. Each surface finds its place in that picture with `measureInWindow` (`useWindowOrigin`, `backdropGeometry.ts`).

A picture is taken:

| When | Why |
|---|---|
| ~0.7 s after the first layout | the first frame of glass |
| 0.65 s after a touch ends (scroll, tap, navigation) | the page has come to rest |
| navigation state change (`AppNavigator.handleStateChange`) | programmatic navigation without a touch |
| app returns to foreground; theme, style or background colour changes | content changed under the glass |

While a finger is down, `calm` (a Reanimated shared value) eases the rim bend to 35% so that glass never shows a picture the page has already moved on from; it returns to 1 when the fresh picture lands.

**Self-capture.** Surfaces are part of the view being photographed. For the two or three frames a capture takes, every surface sets `opacity: 0` (`capturing` in the context) so that it does not become its own backdrop. Expect a brief change of the glass's look at those moments. Three failed captures in a row make the provider stop and the glass stays on its plain look.

## Components (`src/components/glass/`)

| Export | Use |
|---|---|
| `GlassBackdropProvider`, `useGlassBackdrop()` | snapshot owner; `useGlassBackdrop()` is `null` where no provider is mounted (tests) |
| `GlassSurface` | a body of glass behind its children: `variant`, `radius` (`pill` or dp), `tint`, `press`, `clipChildren`, `optics` overrides. Its Skia canvas reaches past the box for the shadow and never takes a touch |
| `GlassEdgeBar` | full-width bar fixed to a screen edge (headers, footers); the glass reaches past the other edges so only the page-facing edge bends |
| `GlassLens` | the pill that travels under a selection (the tab bar's active tab); one canvas the size of its container, moved by shared values |
| `useGlassEnabled()` | glass allowed? |
| `getGlassEffect()` | compiled shader, or `null` if Skia refuses it |

Adopted by: `TabBar` (capsule and travelling lens), `ScreenHeader` and `ExploreScreen` (top bar), `OnboardingScreen` (footer), `Modal` (pane and inset bottom sheet), `SavingOverlay` and `SyncBlockOverlay` (HUD card), `IconButton variant="glass"`.

## When glass is off

`useGlassEnabled()` is false when the person turned **Settings → Appearance → Liquid glass** off (`src/stores/glassStore.ts`), when iOS **Reduce Transparency** is on (`useReduceTransparency`), or for the themes with a hard identity: `neo-brutalist`, `retrofuturistic`, `terminal-mono`, `crt-green`. A surface then draws the plain plate it replaced: native blur on iOS, the solid theme surface on Android. Without a snapshot yet (or if capture fails) a surface draws a translucent tint with the same lighting. There are no per-component fallbacks to maintain.

## Rules for new glass

- One `GlassSurface` is one Skia canvas. Use glass for chrome and containers, never per list row or per toolbar button.
- Glass needs something to bend: do not put it over a flat empty screen.
- Never wrap `GlassSurface` children in an opaque background; the glass is the background.
- Do not edit the shader constants to "taste". The shader is checked in `__tests__/components/glass/glassShader.test.ts` against real Skia (CanvasKit): it must compile, every uniform it declares must be set, the rim must bend while the middle must not.

## Verification status

Shader compilation and rendering are tested in CanvasKit, the capture state machine and the fallbacks in Jest. Real-device behaviour (capture cost and cadence on low-end Android, how `makeImageFromView` treats Metal and TextureView layers) must be checked by hand on iOS and Android.
