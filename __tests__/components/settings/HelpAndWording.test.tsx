import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { HelpGuidesGroup, PlainLanguageGroup } from '@/components/settings/HelpAndWording';
import { useLanguageStyleStore } from '@/stores/languageStyleStore';
import { GUIDE_SLUGS, guideUrl } from '@/utils/guides';

jest.mock('@/contexts/ThemeContext', () => {
  const colors = {
    background: '#fff', surface: '#fff', card: '#eee', border: '#ddd', text: '#000',
    textSecondary: '#666', accent: '#06f', primary: '#06f', error: '#f00',
  };
  return {
    useTheme: () => ({ colors, style: {}, isDark: false }),
    useTokens: () => ({
      colors,
      spacing: { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24 },
      radii: { sm: 4, md: 8, lg: 16, pill: 9999 },
      type: { md: 16 },
    }),
  };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: 'Ionicons' }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { defaultValue?: string }) => options?.defaultValue ?? key,
  }),
  initReactI18next: { type: '3rdParty', init: jest.fn() },
}));

const reactNative = require('react-native') as { Linking: { openURL: jest.Mock } };
const colors = { text: '#000', textSecondary: '#666', accent: '#06f', primary: '#06f' };

describe('Settings wording and guides', () => {
  beforeEach(() => {
    useLanguageStyleStore.setState({ plainLanguage: false, chosen: false, hydrated: true });
  });

  it('flips plain language from the Settings toggle and records the choice', () => {
    const { getByTestId } = render(<PlainLanguageGroup colors={colors} />);
    fireEvent(getByTestId('settings.toggle.plain-language'), 'press');
    expect(useLanguageStyleStore.getState()).toMatchObject({ plainLanguage: true, chosen: true });
  });

  it('links the full guide index from Help & guides, without listing every guide', () => {
    const open = jest.fn().mockResolvedValue(true);
    reactNative.Linking = { openURL: open };
    const { getByTestId, queryByTestId } = render(<HelpGuidesGroup colors={colors} />);

    fireEvent.press(getByTestId('settings.row.guides-all'));
    expect(open).toHaveBeenLastCalledWith(guideUrl());
    for (const slug of GUIDE_SLUGS) {
      expect(queryByTestId(`settings.row.guide-${slug}`)).toBeNull();
    }
  });

  it('puts the glossary guide next to the wording setting', () => {
    const open = jest.fn().mockResolvedValue(true);
    reactNative.Linking = { openURL: open };
    const { getByTestId } = render(<PlainLanguageGroup colors={colors} />);

    fireEvent.press(getByTestId('settings.group.wording.guide'));
    expect(open).toHaveBeenLastCalledWith('https://gitnotes.org/guides/glossary');
  });
});
