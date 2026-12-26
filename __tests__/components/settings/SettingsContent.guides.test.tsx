/**
 * Guide links placed beside the SettingsContent groups they explain.
 * Renders the actual SettingsContent component with focused coverage for:
 * Pro/free/loading rendering, picker open, confirm/cancel/reset, swatch.
 *
 * Uses real SettingsContent with all required props provided;
 * mocks internal hooks (useTokens, useTranslation, useProvidersAvailability)
 * and Alert to verify promptProUpgrade behavior.
 */

import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { SettingsContent } from '../../../src/components/settings/SettingsContent';

// ---------------------------------------------------------------------------
// Module-level mocks (must precede any imports)
// ---------------------------------------------------------------------------

// Mock react-native Alert (used by promptProUpgrade → Alert.alert)
const mockAlertCalls: Array<{ title: string; message: string; buttons: unknown[] }> = [];
jest.mock('react-native', () => {
  const React = require('react');
  const View = (props: object & { children?: React.ReactNode }) =>
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    React.createElement('View', props, (props as any)?.children);
  View.displayName = 'View';
  return {
    __esModule: true,
    AccessibilityInfo: { isReduceMotionEnabled: () => Promise.resolve(false), addEventListener: () => ({ remove: jest.fn() }) },
    StyleSheet: { create: (s: object) => s, flatten: (s: object) => s },
    Platform: { OS: 'ios', select: (o: object) => o },
    PixelRatio: { get: () => 2 },
    Dimensions: { get: () => ({ width: 375, height: 812 }) },
    Image: View, Text: View, TouchableOpacity: View, Pressable: View,
    ScrollView: View, FlatList: View, SectionList: View,
    TextInput: View, Switch: View, ActivityIndicator: View,
    RefreshControl: View, Modal: View, KeyboardAvoidingView: View,
    Linking: { openURL: jest.fn() },
    View,
    useWindowDimensions: () => ({ width: 375, height: 812, scale: 2, fontScale: 1 }),
    Alert: {
      alert: jest.fn((title: string, message: string, buttons: unknown[]) => {
        mockAlertCalls.push({ title, message, buttons });
      }),
    },
  };
});

// Mock useTranslation to provide t function
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: object) => {
      if (opts && 'defaultValue' in opts) return (opts as { defaultValue: string }).defaultValue;
      return key;
    },
    i18n: { changeLanguage: jest.fn() },
  }),
}));

// Mock ThemeContext useTokens hook
jest.mock('../../../src/contexts/ThemeContext', () => ({
  useTheme: () => ({
    theme: 'light',
    colors: {
      background: '#ffffff',
      surface: '#f0f0f0',
      primary: '#007AFF',
      accent: '#3b82f6',
      text: '#000000',
      textSecondary: '#666666',
      border: '#cccccc',
      error: '#FF3B30',
      elevated: '#e5e5ea',
    },
    setTheme: jest.fn(),
    style: 'light',
    setStyle: jest.fn(),
    accentColor: null,
    setAccentColor: jest.fn(),
  }),
  useTokens: () => ({
    radii: { sm: 4, md: 8, lg: 12 },
    spacing: { 1: 4, 2: 8, 3: 12, 4: 16 },
    type: { xs: 10, sm: 12, md: 14, lg: 16, xl: 20 },
    colors: {
      background: '#ffffff',
      surface: '#f0f0f0',
      primary: '#007AFF',
      accent: '#3b82f6',
      text: '#000000',
      textSecondary: '#666666',
      border: '#cccccc',
      error: '#FF3B30',
      elevated: '#e5e5ea',
    },
  }),
}));

jest.mock('../../../src/hooks/useProviderAvailability', () => ({
  useProvidersAvailability: jest.fn(() => ({})),
}));

jest.mock('expo-constants', () => ({
  default: { expoConfig: { extra: {} } },
}));

jest.mock('expo-file-system/legacy', () => ({
  DocumentDirectory: '',
  File: {},
  Directory: {},
  Paths: {},
}));

jest.mock('expo-image', () => ({
  Image: 'Image',
}));

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

jest.mock('../../../src/services/ai/AIMemoryIndexService', () => ({
  aiMemoryIndex: { build: jest.fn() },
}));

jest.mock('../../../src/services/TierLimits', () => ({
  FREE_TIER_MAX_REPOS: 5,
  FREE_TIER_MAX_ACCOUNTS: 3,
}));

jest.mock('../../../src/i18n', () => ({
  SUPPORTED_LANGUAGES: [],
  getLanguagePreference: jest.fn(() => Promise.resolve('en')),
  setLanguage: jest.fn(),
}));

jest.mock('../../../src/components/settings/settingsStyles', () => ({
  settingsStyles: {},
}));

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

jest.mock('@react-navigation/native-stack', () => ({}));

jest.mock('query-string', () => ({ default: { stringify: jest.fn() } }));

// Mock HexColorPickerModal — must use require() in factory (jest rules)
jest.mock('../../../src/components/HexColorPickerModal', () => {
  const React = require('react');
  const { View, Text, TouchableOpacity } = require('react-native');
  return {
    __esModule: true,
    default: function MockHexColorPickerModal({
      visible,
      initialColor,
      onClose,
      onSelect,
    }: {
      visible: boolean;
      initialColor?: string | null;
      onClose: () => void;
      onSelect: (hex: string | null) => void;
    }) {
      if (!visible) return null;
      return React.createElement(View, { testID: 'hex-color-picker-modal' },
        React.createElement(Text, { testID: 'hex-color-picker-modal.initial' }, initialColor ?? 'none'),
        React.createElement(TouchableOpacity, { testID: 'hex-color-picker-confirm', onPress: () => onSelect('#aabbcc') },
          React.createElement(Text, null, 'Done')),
        React.createElement(TouchableOpacity, { testID: 'hex-color-picker-cancel', onPress: onClose },
          React.createElement(Text, null, 'Cancel')),
        React.createElement(TouchableOpacity, { testID: 'hex-color-picker-clear', onPress: () => onSelect(null) },
          React.createElement(Text, null, 'Reset')),
      );
    },
  };
});

// ---------------------------------------------------------------------------
// Minimal required props factory
// ---------------------------------------------------------------------------
interface TestSettingsContentProps {
  colors: Record<string, string>;
  headerHeight: number;
  tabBarHeight: number;
  theme: 'light' | 'dark' | 'system';
  uiStyle: 'flat' | 'neumorphic';
  accounts: unknown[];
  activeAccountId: string | null;
  authState: { isAuthenticated: boolean };
  repositories: unknown[];
  syncingRepo: string | null;
  cloningRepo: string | null;
  templatesRepoPref: unknown | null;
  isSyncingExistingTemplates: boolean;
  isAIEnabled: boolean;
  selectedModelName: string;
  actionMode: 'auto' | 'confirm';
  chatStorageLabel: string;
  providers: unknown[];
  setTheme: (t: 'light' | 'dark' | 'system') => void;
  setStyle: (s: 'flat' | 'neumorphic') => void;
  onOpenConnectToken: () => void;
  onOpenAddAccount: () => void;
  onSwitchAccount: (id: string) => void | Promise<void>;
  onRemoveAccount: (id: string, login: string) => void;
  onRemoveToken: () => void;
  onDisconnectHost: (hostId: string) => void;
  onAddHost: (preset?: string) => void;
  onAddHostLocked: () => void;
  accountSummaries: unknown[];
  onOpenRepoPicker: () => void;
  onSyncRepo: (repo: unknown) => void;
  onRemoveRepo: (repo: unknown) => void;
  lfsPending: Record<string, { count: number; bytes: number }>;
  lfsDownloadingRepo: string | null;
  onDownloadLfsObjects: (repo: unknown) => void;
  onOpenTemplatesRepoPicker: () => void;
  onSyncExistingTemplates: () => void;
  onClearTemplatesRepo: () => void;
  onOpenRenderStyleSettings: () => void;
  onClearData: () => void;
  onResetOnboarding: () => void;
  isPro: boolean;
  isProLoading: boolean;
  proStatusLabel: string;
  onOpenPaywall: () => void;
  accentColor: string | null;
  setAccentColor: (color: string | null) => void;
  onOpenAccentColorPicker: () => void;
  onManageTemplates: () => void;
  onToggleAI: () => void;
  onOpenModelSelector: () => void;
  onToggleActionMode: () => void;
  onOpenChatRepoPicker: () => void;
  onProviderPress: (provider: unknown) => void;
  onAddProvider: () => void;
  dailyQuoteEnabled: boolean;
  onToggleDailyQuote: () => void;
  aiPersonalizationEnabled: boolean;
  onToggleAiPersonalization: () => void;
  githubToolsEnabled: boolean;
  onToggleGithubTools: () => void;
  dailyQuotePersonalizationEnabled: boolean;
  onToggleDailyQuotePersonalization: () => void;
  isBiometricLockEnabled: boolean;
  isBiometricAvailable: boolean;
  biometricKind: unknown;
  biometricLabel: string;
  lockTimeout: number;
  onToggleBiometricLock: (v: boolean) => void;
  onSetLockTimeout: (v: number) => void;
  isBackgroundSyncEnabled: boolean;
  onToggleBackgroundSync: () => void;
  floatingGitButtonVisible: boolean;
  onToggleFloatingGitButton: () => void;
  syncPaused: boolean;
  onToggleSyncPaused: (value: boolean) => void;
  syncHealth: { status: string; lastRunAt: number; lastCompletedAt: number; lastFailedAt: number; consecutiveFailures: number };
  onToggleSSH: (hostId: string) => void;
  hostUseSsh: Record<string, boolean>;
  oauthLoading: Record<string, boolean>;
  oauthError: Record<string, string | null>;
  appLoading: Record<string, boolean>;
  appError: Record<string, string | null>;
  onConnectOAuth: (hostId: string | null) => void;
  onDisconnectOAuth: (hostId: string) => void;
  onConnectGitHubApp: (hostId: string | null) => void;
  onDisconnectGitHubApp: (hostId: string) => void;
}

function makeProps(overrides: Partial<TestSettingsContentProps> = {}): TestSettingsContentProps {
  return {
    colors: {
      background: '#ffffff', surface: '#f0f0f0', primary: '#007AFF', accent: '#3b82f6',
      text: '#000000', textSecondary: '#666666', border: '#cccccc', error: '#FF3B30', elevated: '#e5e5ea',
    },
    headerHeight: 100,
    tabBarHeight: 80,
    theme: 'light',
    uiStyle: 'flat',
    accounts: [],
    activeAccountId: null,
    authState: { isAuthenticated: false },
    repositories: [],
    syncingRepo: null,
    cloningRepo: null,
    templatesRepoPref: null,
    isSyncingExistingTemplates: false,
    isAIEnabled: false,
    selectedModelName: '',
    actionMode: 'auto',
    chatStorageLabel: '',
    providers: [],
    setTheme: jest.fn(),
    setStyle: jest.fn(),
    onOpenConnectToken: jest.fn(),
    onOpenAddAccount: jest.fn(),
    onSwitchAccount: jest.fn(),
    onRemoveAccount: jest.fn(),
    onRemoveToken: jest.fn(),
    onDisconnectHost: jest.fn(),
    onAddHost: jest.fn(),
    onAddHostLocked: jest.fn(),
    accountSummaries: [],
    onOpenRepoPicker: jest.fn(),
    onSyncRepo: jest.fn(),
    onRemoveRepo: jest.fn(),
    lfsPending: {},
    lfsDownloadingRepo: null,
    onDownloadLfsObjects: jest.fn(),
    onOpenTemplatesRepoPicker: jest.fn(),
    onSyncExistingTemplates: jest.fn(),
    onClearTemplatesRepo: jest.fn(),
    onOpenRenderStyleSettings: jest.fn(),
    onClearData: jest.fn(),
    onResetOnboarding: jest.fn(),
    isPro: false,
    isProLoading: false,
    proStatusLabel: 'Upgrade',
    onOpenPaywall: jest.fn(),
    accentColor: null,
    setAccentColor: jest.fn(),
    onOpenAccentColorPicker: jest.fn(),
    onManageTemplates: jest.fn(),
    onToggleAI: jest.fn(),
    onOpenModelSelector: jest.fn(),
    onToggleActionMode: jest.fn(),
    onOpenChatRepoPicker: jest.fn(),
    onProviderPress: jest.fn(),
    onAddProvider: jest.fn(),
    dailyQuoteEnabled: false,
    onToggleDailyQuote: jest.fn(),
    aiPersonalizationEnabled: false,
    onToggleAiPersonalization: jest.fn(),
    githubToolsEnabled: false,
    onToggleGithubTools: jest.fn(),
    dailyQuotePersonalizationEnabled: false,
    onToggleDailyQuotePersonalization: jest.fn(),
    isBiometricLockEnabled: false,
    isBiometricAvailable: false,
    biometricKind: null,
    biometricLabel: '',
    lockTimeout: 0,
    onToggleBiometricLock: jest.fn(),
    onSetLockTimeout: jest.fn(),
    isBackgroundSyncEnabled: false,
    onToggleBackgroundSync: jest.fn(),
    floatingGitButtonVisible: false,
    onToggleFloatingGitButton: jest.fn(),
    syncPaused: false,
    onToggleSyncPaused: jest.fn(),
    syncHealth: { status: 'ok', lastRunAt: 0, lastCompletedAt: 0, lastFailedAt: 0, consecutiveFailures: 0 },
    onToggleSSH: jest.fn(),
    hostUseSsh: {},
    oauthLoading: { '__fresh__': false },
    oauthError: { '__fresh__': null },
    appLoading: { '__fresh__': false },
    appError: { '__fresh__': null },
    onConnectOAuth: jest.fn(),
    onDisconnectOAuth: jest.fn(),
    onConnectGitHubApp: jest.fn(),
    onDisconnectGitHubApp: jest.fn(),
    ...overrides,
  };
}


// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------
const GUIDE_PLACEMENTS: ReadonlyArray<readonly [string, string, string]> = [
  ['accounts', 'connect-your-account', 'Connect your account'],
  ['quick-setup', 'getting-started', 'Getting started'],
  ['repositories', 'where-to-store-your-notes', 'Where to store your notes'],
  ['sync', 'saving-and-syncing', 'Saving and syncing'],
  ['templates', 'capture-and-organize', 'Capture and organize'],
  ['ai', 'ai-assistant', 'AI assistant'],
  ['wording', 'glossary', 'Plain-English glossary'],
];

describe('SettingsContent guide placements', () => {
  beforeEach(() => {
    (Linking.openURL as jest.Mock).mockReset().mockResolvedValue(true);
  });

  it.each(GUIDE_PLACEMENTS)('%s group links to its own guide with a guide-specific label', (group, slug, label) => {
    const { getByTestId } = render(<SettingsContent {...makeProps()} />);
    const link = getByTestId(`settings.group.${group}.guide`);

    expect(link.props.accessibilityLabel).toBe(label);
    fireEvent.press(link);
    expect(Linking.openURL).toHaveBeenLastCalledWith(`https://gitnotes.org/guides/${slug}`);
  });

  it('shows the sync-engine guide only once a repository exists', () => {
    const none = render(<SettingsContent {...makeProps({ repositories: [] })} />);
    expect(none.queryByTestId('settings.group.sync-engine.guide')).toBeNull();
    none.unmount();

    const repo = { id: 'r', path: 'o/r', name: 'r', localPath: '/r', branch: 'main' };
    const some = render(<SettingsContent {...makeProps({ repositories: [repo] })} />);
    fireEvent.press(some.getByTestId('settings.group.sync-engine.guide'));
    expect(Linking.openURL).toHaveBeenLastCalledWith('https://gitnotes.org/guides/saving-and-syncing');
  });

  it('shows the publish guide only when publishing is available', () => {
    const without = render(<SettingsContent {...makeProps()} />);
    expect(without.queryByTestId('settings.group.publish-site.guide')).toBeNull();
    without.unmount();

    const publish = render(<SettingsContent {...makeProps({ onPublishSite: jest.fn() } as never)} />);
    fireEvent.press(publish.getByTestId('settings.group.publish-site.guide'));
    expect(Linking.openURL).toHaveBeenLastCalledWith('https://gitnotes.org/guides/publish-your-notes');
  });

  it('shows the providers guide when AI is on, under its own group', () => {
    const { getByTestId } = render(<SettingsContent {...makeProps({ isAIEnabled: true })} />);
    fireEvent.press(getByTestId('settings.group.providers.guide'));
    expect(Linking.openURL).toHaveBeenLastCalledWith('https://gitnotes.org/guides/ai-assistant');
  });

  it('no longer lists every guide under Help & guides', () => {
    const { queryByTestId, getByTestId } = render(<SettingsContent {...makeProps()} />);
    expect(getByTestId('settings.row.guides-all')).toBeTruthy();
    expect(queryByTestId('settings.row.guide-glossary')).toBeNull();
  });
});

describe('SettingsContent reminders', () => {
  it.each([
    [true, false, true],
    [true, true, true],
    [false, false, false],
    [false, true, false],
  ])('with Pro %s and AI %s, reminders shown: %s', (isPro, isAIEnabled, shown) => {
    const { queryByTestId } = render(<SettingsContent {...makeProps({ isPro, isAIEnabled })} />);
    expect(queryByTestId('reminders.button.add') !== null).toBe(shown);
  });
});
