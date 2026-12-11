import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState, View, type LayoutChangeEvent } from 'react-native';
import {
  FilterMode,
  makeImageFromView,
  MipmapMode,
  Skia,
  TileMode,
  type SkImage,
} from '@shopify/react-native-skia';
import { useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useTheme } from '../../contexts/ThemeContext';
import { frostSigmaPx, snapshotScale, SOFT_SCALE } from './backdropGeometry';
import { useGlassEnabled } from './useGlassEnabled';

/** A picture of the screen behind the glass, and a blurred copy of it for the frost. */
export interface GlassSnapshot {
  id: number;
  sharp: SkImage;
  soft: SkImage;
  /** Snapshot px per dp. */
  scale: number;
  softScale: number;
  /** Where the captured view's top-left lies in the window, in dp. */
  source: { x: number; y: number };
  width: number;
  height: number;
}

export interface GlassBackdropValue {
  snapshot: GlassSnapshot | null;
  /** True while the glass hides itself so that it is not part of its own backdrop. */
  capturing: boolean;
  /**
   * 1 once the picture is fresh, easing lower while a finger is on the page: the rim bend then
   * relaxes instead of showing a picture the page has moved on from.
   */
  calm: SharedValue<number>;
  requestCapture: () => void;
}

const GlassBackdropContext = createContext<GlassBackdropValue | null>(null);

/** The backdrop the glass bends, or `null` where no provider is mounted (the glass then draws plain). */
export function useGlassBackdrop(): GlassBackdropValue | null {
  return useContext(GlassBackdropContext);
}

const FIRST_CAPTURE_MS = 700;
const SETTLE_MS = 650;
const THEME_CAPTURE_MS = 350;
const MIN_GAP_MS = 400;
const FRAMES_HIDDEN_BEFORE_CAPTURE = 2;
const CALM_WHILE_TOUCHING = 0.35;
const DISPOSE_OLD_AFTER_MS = 1500;
const MAX_CONSECUTIVE_FAILURES = 3;

function waitFrames(frames: number): Promise<void> {
  return new Promise((resolve) => {
    let remaining = frames;
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function measureInWindow(view: View): Promise<{ x: number; y: number }> {
  return new Promise((resolve) => {
    view.measureInWindow((x, y) => resolve({ x, y }));
  });
}

/**
 * Blurred copy at a fraction of the size: frost is read from it with one bilinear tap, so the
 * shader never loops over a kernel. Falls back to the sharp picture if no surface can be made.
 */
function makeSoftImage(image: SkImage, scale: number): SkImage {
  const width = Math.max(1, Math.round(image.width() * SOFT_SCALE));
  const height = Math.max(1, Math.round(image.height() * SOFT_SCALE));
  const surface = Skia.Surface.MakeOffscreen(width, height) ?? Skia.Surface.Make(width, height);
  if (!surface) return image;
  const sigma = frostSigmaPx(scale);
  const paint = Skia.Paint();
  paint.setImageFilter(Skia.ImageFilter.MakeBlur(sigma, sigma, TileMode.Clamp, null));
  const canvas = surface.getCanvas();
  canvas.drawImageRectOptions(
    image,
    Skia.XYWHRect(0, 0, image.width(), image.height()),
    Skia.XYWHRect(0, 0, width, height),
    FilterMode.Linear,
    MipmapMode.None,
    paint,
  );
  surface.flush();
  return surface.makeImageSnapshot();
}

function disposeLater(image: SkImage | undefined): void {
  if (!image) return;
  setTimeout(() => {
    try {
      image.dispose();
    } catch {
      /* already released */
    }
  }, DISPOSE_OLD_AFTER_MS);
}

interface GlassBackdropProviderProps {
  children: ReactNode;
}

/**
 * Wraps the app and keeps a snapshot of it for the glass to bend. Capturing the view is the only
 * way to read what native views draw on iOS and Android, so a picture is taken when the app
 * settles: after launch, after every touch (scroll, tap, navigation) has come to rest, on
 * foreground and on a theme change. Surfaces hide for the couple of frames the capture takes.
 */
export function GlassBackdropProvider({ children }: GlassBackdropProviderProps) {
  const enabled = useGlassEnabled();
  const { isDark, style, colors } = useTheme();
  const sourceRef = useRef<View>(null);
  const sourceSize = useRef({ width: 0, height: 0 });
  const calm = useSharedValue(1);
  const [snapshot, setSnapshot] = useState<GlassSnapshot | null>(null);
  const [capturing, setCapturing] = useState(false);

  const snapshotRef = useRef<GlassSnapshot | null>(null);
  const inFlight = useRef(false);
  const queued = useRef(false);
  const lastCaptureAt = useRef(0);
  const failures = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const nextId = useRef(1);
  const alive = useRef(true);

  const runCapture = useCallback(async () => {
    const view = sourceRef.current;
    if (!view || sourceSize.current.width <= 0 || AppState.currentState !== 'active') return;
    if (inFlight.current) {
      queued.current = true;
      return;
    }
    inFlight.current = true;
    try {
      setCapturing(true);
      await waitFrames(FRAMES_HIDDEN_BEFORE_CAPTURE);
      const [image, origin] = await Promise.all([makeImageFromView(sourceRef), measureInWindow(view)]);
      setCapturing(false);
      if (!image || !alive.current) return;
      const scale = snapshotScale(image.width(), sourceSize.current.width);
      const next: GlassSnapshot = {
        id: nextId.current++,
        sharp: image,
        soft: makeSoftImage(image, scale),
        scale,
        softScale: SOFT_SCALE,
        source: origin,
        width: image.width(),
        height: image.height(),
      };
      const previous = snapshotRef.current;
      snapshotRef.current = next;
      setSnapshot(next);
      calm.value = withTiming(1, { duration: 260 });
      failures.current = 0;
      lastCaptureAt.current = Date.now();
      disposeLater(previous?.sharp);
      if (previous && previous.soft !== previous.sharp) disposeLater(previous.soft);
    } catch (error) {
      failures.current += 1;
      if (failures.current === MAX_CONSECUTIVE_FAILURES) {
        console.warn('[GlassBackdrop] capture keeps failing, glass stays plain:', error);
      }
    } finally {
      setCapturing(false);
      inFlight.current = false;
      if (queued.current && alive.current) {
        queued.current = false;
        timer.current = setTimeout(() => void runCapture(), MIN_GAP_MS);
      }
    }
  }, [calm]);

  const schedule = useCallback(
    (delay: number) => {
      if (!enabled || failures.current >= MAX_CONSECUTIVE_FAILURES) return;
      clearTimeout(timer.current);
      const wait = Math.max(delay, lastCaptureAt.current + MIN_GAP_MS - Date.now());
      timer.current = setTimeout(() => {
        timer.current = undefined;
        void runCapture();
      }, wait);
    },
    [enabled, runCapture],
  );

  const requestCapture = useCallback(() => schedule(SETTLE_MS), [schedule]);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      clearTimeout(timer.current);
      snapshotRef.current = null;
      setSnapshot(null);
      return;
    }
    schedule(FIRST_CAPTURE_MS);
  }, [enabled, schedule]);

  useEffect(() => {
    if (enabled) schedule(THEME_CAPTURE_MS);
  }, [enabled, isDark, style, colors.background, schedule]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') schedule(THEME_CAPTURE_MS);
    });
    return () => subscription.remove();
  }, [schedule]);

  const onLayout = useCallback(
    (event: LayoutChangeEvent) => {
      sourceSize.current = event.nativeEvent.layout;
      schedule(FIRST_CAPTURE_MS);
    },
    [schedule],
  );

  const onTouchStart = useCallback(() => {
    clearTimeout(timer.current);
    calm.value = withTiming(CALM_WHILE_TOUCHING, { duration: 120 });
  }, [calm]);

  const onTouchEnd = useCallback(() => schedule(SETTLE_MS), [schedule]);

  const value = useMemo<GlassBackdropValue>(
    () => ({ snapshot, capturing, calm, requestCapture }),
    [snapshot, capturing, calm, requestCapture],
  );

  return (
    <GlassBackdropContext.Provider value={value}>
      <View
        ref={sourceRef}
        collapsable={false}
        style={{ flex: 1 }}
        onLayout={onLayout}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={onTouchEnd}
      >
        {children}
      </View>
    </GlassBackdropContext.Provider>
  );
}
