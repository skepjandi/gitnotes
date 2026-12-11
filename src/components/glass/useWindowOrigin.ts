import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { View } from 'react-native';

const REMEASURE_DELAY_MS = 450;

interface WindowOrigin {
  ref: RefObject<View | null>;
  /** Top-left of the view in the window, in dp; `null` until measured. */
  origin: { x: number; y: number } | null;
  measure: () => void;
}

/**
 * Where a view sits in the window. Measured on layout, again once transitions have had time to
 * finish (a screen sliding in reports a moving place), and again whenever `refreshKey` changes.
 */
export function useWindowOrigin(refreshKey: unknown): WindowOrigin {
  const ref = useRef<View>(null);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);

  const measure = useCallback(() => {
    ref.current?.measureInWindow((x, y) => {
      setOrigin((prev) => (prev && prev.x === x && prev.y === y ? prev : { x, y }));
    });
  }, []);

  useEffect(() => {
    measure();
    const timer = setTimeout(measure, REMEASURE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [measure, refreshKey]);

  return { ref, origin, measure };
}
