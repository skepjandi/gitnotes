import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { applyPlainLanguage } from '../i18n';

export const PLAIN_LANGUAGE_KEY = '@gitnotes:plain_language';

interface LanguageStyleState {
  /** Everyday wording ("save a version", "notebook") instead of Git terms ("commit", "repository"). */
  plainLanguage: boolean;
  /** True once the user picked a style in onboarding or Settings (persisted). */
  chosen: boolean;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  /** Used by the Settings toggle and the onboarding audience picker. */
  setPlainLanguage: (next: boolean) => Promise<void>;
  /** Forget the saved choice so the next onboarding asks again; current wording stays until restart. */
  resetChoice: () => Promise<void>;
}

/**
 * Wording preference. The onboarding audience question sets the initial value
 * (everyday → plain wording); Settings → Plain language changes it any time.
 * Technical wording stays the default for anyone who never chose.
 */
export const useLanguageStyleStore = create<LanguageStyleState>()((set, get) => ({
  plainLanguage: false,
  chosen: false,
  hydrated: false,

  hydrate: async () => {
    if (get().hydrated) return;
    let plainLanguage = false;
    let chosen = false;
    try {
      const raw = await AsyncStorage.getItem(PLAIN_LANGUAGE_KEY);
      chosen = raw === 'true' || raw === 'false';
      plainLanguage = raw === 'true';
    } catch (error) {
      console.warn('[LanguageStyleStore] hydrate failed:', error);
    }
    applyPlainLanguage(plainLanguage);
    set({ plainLanguage, chosen, hydrated: true });
  },

  setPlainLanguage: async (next) => {
    applyPlainLanguage(next);
    set({ plainLanguage: next, chosen: true });
    try {
      await AsyncStorage.setItem(PLAIN_LANGUAGE_KEY, String(next));
    } catch (error) {
      console.warn('[LanguageStyleStore] persist failed:', error);
    }
  },

  resetChoice: async () => {
    set({ chosen: false });
    try {
      await AsyncStorage.removeItem(PLAIN_LANGUAGE_KEY);
    } catch (error) {
      console.warn('[LanguageStyleStore] reset failed:', error);
    }
  },
}));
