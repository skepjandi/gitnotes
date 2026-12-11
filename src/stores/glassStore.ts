import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const GLASS_KEY = '@gitnotes:liquid_glass';

interface GlassState {
  enabled: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setEnabled: (next: boolean) => Promise<void>;
}

/**
 * Device-local switch for the liquid-glass chrome. On by default; off restores the
 * plain translucent surfaces for people who prefer them or run on weak GPUs.
 */
export const useGlassStore = create<GlassState>()((set, get) => ({
  enabled: true,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    let enabled = true;
    try {
      const raw = await AsyncStorage.getItem(GLASS_KEY);
      if (raw === 'false') enabled = false;
    } catch (error) {
      console.warn('[GlassStore] hydrate failed:', error);
    }
    if (!get().hydrated) set({ enabled, hydrated: true });
  },

  setEnabled: async (next) => {
    set({ enabled: next, hydrated: true });
    try {
      await AsyncStorage.setItem(GLASS_KEY, next ? 'true' : 'false');
    } catch (error) {
      console.warn('[GlassStore] persist failed:', error);
    }
  },
}));

/** Whether the user wants liquid glass; hydrates the persisted choice on first use. */
export function useGlassPreference(): boolean {
  const enabled = useGlassStore((s) => s.enabled);
  const hydrate = useGlassStore((s) => s.hydrate);
  React.useEffect(() => {
    void hydrate();
  }, [hydrate]);
  return enabled;
}
