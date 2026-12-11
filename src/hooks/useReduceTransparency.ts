import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * `true` when iOS "Reduce Transparency" is on. Android has no equivalent system setting,
 * so it always reports `false` there.
 */
export function useReduceTransparency(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'ios') return undefined;
    let cancelled = false;
    AccessibilityInfo.isReduceTransparencyEnabled?.()
      .then((enabled: boolean) => {
        if (!cancelled) setReduced(enabled);
      })
      .catch(() => {
        if (!cancelled) setReduced(false);
      });
    const subscription = AccessibilityInfo.addEventListener?.('reduceTransparencyChanged', setReduced);
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, []);

  return reduced;
}
