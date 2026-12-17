/**
 * Plain-language overlay: every override must target a real English string
 * with identical placeholders, and switching it on/off must rewrite/restore
 * the live translations.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import en from '@/i18n/en.json';
import plainEnglish from '@/i18n/plainEnglish.json';
import i18n, { applyPlainLanguage } from '@/i18n';
import { PLAIN_LANGUAGE_KEY, useLanguageStyleStore } from '@/stores/languageStyleStore';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Array<[string, string]> {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${prefix}${key}`, value] as [string, string]] : leaves(value, `${prefix}${key}.`),
  );
}

function lookup(tree: Tree, path: string): string | Tree | undefined {
  return path.split('.').reduce<string | Tree | undefined>(
    (node, part) => (node && typeof node === 'object' ? node[part] : undefined),
    tree,
  );
}

const placeholders = (text: string) => (text.match(/{{\s*[\w.]+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

describe('plainEnglish overlay', () => {
  const entries = leaves(plainEnglish as Tree);

  it('only overrides existing English strings and keeps their placeholders', () => {
    expect(entries.length).toBeGreaterThan(100);
    for (const [path, text] of entries) {
      const original = lookup(en as Tree, path);
      expect({ path, exists: typeof original === 'string' }).toEqual({ path, exists: true });
      expect({ path, placeholders: placeholders(text) }).toEqual({
        path,
        placeholders: placeholders(original as string),
      });
    }
  });

  it('never leaves the Git terms it was written to replace in the tab and button labels', () => {
    for (const path of ['tabs.explore', 'onboarding.githubAuth.pat', 'onboarding.tour.git.stepPush']) {
      const text = lookup(plainEnglish as Tree, path) as string;
      expect(text).not.toMatch(/\b(git|commit|push|repo|repository|token|PAT)\b/i);
    }
  });

  it('rewrites the live strings when switched on and restores the originals when off', () => {
    const original = lookup(en as Tree, 'tabs.explore') as string;
    const plain = lookup(plainEnglish as Tree, 'tabs.explore') as string;
    expect(plain).not.toBe(original);

    applyPlainLanguage(true);
    expect(i18n.getResource('en', 'translation', 'tabs.explore')).toBe(plain);

    applyPlainLanguage(false);
    expect(i18n.getResource('en', 'translation', 'tabs.explore')).toBe(original);
  });
});

describe('languageStyleStore', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    useLanguageStyleStore.setState({ plainLanguage: false, chosen: false, hydrated: false });
    applyPlainLanguage(false);
  });

  it('defaults to technical wording until a choice is saved', async () => {
    await useLanguageStyleStore.getState().hydrate();
    expect(useLanguageStyleStore.getState()).toMatchObject({ plainLanguage: false, chosen: false, hydrated: true });
  });

  it('persists the choice, applies it, and restores it on the next launch', async () => {
    await useLanguageStyleStore.getState().setPlainLanguage(true);
    expect(await AsyncStorage.getItem(PLAIN_LANGUAGE_KEY)).toBe('true');
    expect(i18n.getResource('en', 'translation', 'tabs.explore')).toBe(lookup(plainEnglish as Tree, 'tabs.explore'));

    applyPlainLanguage(false);
    useLanguageStyleStore.setState({ plainLanguage: false, chosen: false, hydrated: false });
    await useLanguageStyleStore.getState().hydrate();

    expect(useLanguageStyleStore.getState()).toMatchObject({ plainLanguage: true, chosen: true });
    expect(i18n.getResource('en', 'translation', 'tabs.explore')).toBe(lookup(plainEnglish as Tree, 'tabs.explore'));
  });

  it('a Settings switch back to technical wording is remembered as a choice', async () => {
    await useLanguageStyleStore.getState().setPlainLanguage(true);
    await useLanguageStyleStore.getState().setPlainLanguage(false);
    expect(await AsyncStorage.getItem(PLAIN_LANGUAGE_KEY)).toBe('false');
    expect(useLanguageStyleStore.getState().chosen).toBe(true);
    expect(i18n.getResource('en', 'translation', 'tabs.explore')).toBe(lookup(en as Tree, 'tabs.explore'));
  });

  it('resetChoice makes onboarding ask again after a restart without flipping the wording now', async () => {
    await useLanguageStyleStore.getState().setPlainLanguage(true);
    await useLanguageStyleStore.getState().resetChoice();
    expect(await AsyncStorage.getItem(PLAIN_LANGUAGE_KEY)).toBeNull();
    expect(useLanguageStyleStore.getState()).toMatchObject({ plainLanguage: true, chosen: false });
  });
});
