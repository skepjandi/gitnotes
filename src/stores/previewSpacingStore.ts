import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { DEFAULT_PREVIEW_SPACING, isPreviewSpacing, type PreviewSpacing } from '../utils/previewSpacing';

const SPACING_KEY = '@gitnotes:preview_spacing';

interface PreviewSpacingState {
  spacing: PreviewSpacing;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setSpacing: (next: PreviewSpacing) => Promise<void>;
}

/**
 * Vertical-rhythm preference for the rendered markdown preview. Device-local;
 * unlike render styles it needs no repo binding or Pro entitlement.
 */
export const usePreviewSpacingStore = create<PreviewSpacingState>()((set, get) => ({
  spacing: DEFAULT_PREVIEW_SPACING,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    let spacing = DEFAULT_PREVIEW_SPACING;
    try {
      const raw = await AsyncStorage.getItem(SPACING_KEY);
      if (isPreviewSpacing(raw)) spacing = raw;
    } catch (error) {
      console.warn('[PreviewSpacingStore] hydrate failed:', error);
    }
    // A choice made while the read was in flight (setSpacing marks hydrated) wins.
    if (!get().hydrated) set({ spacing, hydrated: true });
  },

  setSpacing: async (next) => {
    set({ spacing: next, hydrated: true });
    try {
      await AsyncStorage.setItem(SPACING_KEY, next);
    } catch (error) {
      console.warn('[PreviewSpacingStore] persist failed:', error);
    }
  },
}));

/** Current spacing preset; hydrates the persisted value on first use. */
export function usePreviewSpacing(): PreviewSpacing {
  const spacing = usePreviewSpacingStore((s) => s.spacing);
  const hydrate = usePreviewSpacingStore((s) => s.hydrate);
  React.useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return spacing;
}
