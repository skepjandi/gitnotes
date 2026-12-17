import { ActivityIndicator, Linking, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { openGuide } from '../../utils/guides';
import { Button, Surface } from '../ui';
import type { IoniconName } from './TourPage';

const GITHUB_SIGNUP_URL = 'https://github.com/signup';

interface IntroPoint {
  readonly icon: IoniconName;
  readonly key: string;
  readonly leadDefault: string;
  readonly textDefault: string;
}

const INTRO_POINTS: readonly IntroPoint[] = [
  {
    icon: 'create-outline',
    key: 'write',
    leadDefault: 'Write like normal',
    textDefault: 'Type notes, to-do lists and drawings, just like any other notes app.',
  },
  {
    icon: 'cloud-upload-outline',
    key: 'backup',
    leadDefault: 'Backed up when you choose',
    textDefault: 'Your edits are saved on your device straight away. When you are ready, the sync button backs them up online.',
  },
  {
    icon: 'lock-closed-outline',
    key: 'yours',
    leadDefault: 'Always yours',
    textDefault: 'Your notes are ordinary files in an online account you control. Nothing is locked inside our app.',
  },
];

/** Everyday onboarding, step 1: what the app is, without jargon. */
export function EverydayIntro() {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View className="flex-1 px-8 justify-center" testID="onboarding.page.welcome-everyday">
      <View className="items-center">
        <Surface elevation="raised" radius="pill" className="w-[112px] h-[112px] items-center justify-center mb-6">
          <Ionicons name="journal-outline" size={54} color={colors.accent} />
        </Surface>
        <Text
          accessibilityRole="header"
          className="text-center"
          style={{ color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.7, lineHeight: 36 }}
        >
          {t('onboarding.everyday.introTitle', { defaultValue: 'Welcome to GitNot\u0113s' })}
        </Text>
        <Text className="text-base text-center leading-6 mt-3" style={{ color: colors.textSecondary }}>
          {t('onboarding.everyday.introBody', {
            defaultValue:
              'A notes app where your notes belong to you. They are kept in your own online notebook, so they are safe and you can open them anywhere.',
          })}
        </Text>
      </View>

      <View className="mt-7 gap-4">
        {INTRO_POINTS.map((point) => (
          <View key={point.key} className="flex-row items-start gap-3">
            <View
              className="items-center justify-center rounded-full"
              style={{ width: 40, height: 40, backgroundColor: `${colors.accent}1A` }}
            >
              <Ionicons name={point.icon} size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>
                {t(`onboarding.everyday.intro.${point.key}.lead`, { defaultValue: point.leadDefault })}
              </Text>
              <Text className="mt-0.5 leading-5" style={{ color: colors.textSecondary, fontSize: 14 }}>
                {t(`onboarding.everyday.intro.${point.key}.text`, { defaultValue: point.textDefault })}
              </Text>
            </View>
          </View>
        ))}
      </View>

      <Button
        variant="ghost"
        testID="onboarding.button.guide-getting-started"
        onPress={() => openGuide('getting-started')}
        label={t('onboarding.everyday.guideGettingStarted', { defaultValue: 'New here? Read the beginner\u2019s guide' })}
        leadingIcon={<Ionicons name="book-outline" size={16} color={colors.accent} />}
        style={{ marginTop: 20, alignSelf: 'center' }}
      />
    </View>
  );
}

interface EverydayStorageProps {
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly onContinueWithGitHub: () => void;
  readonly onUseAnotherService: () => void;
}

/** Everyday onboarding, step 2: where notes are kept, with the easy route first. */
export function EverydayStorage({ isLoading, error, onContinueWithGitHub, onUseAnotherService }: EverydayStorageProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <View className="flex-1 px-8 justify-center" testID="onboarding.page.storage">
      <View className="items-center">
        <Surface elevation="raised" radius="pill" className="w-[112px] h-[112px] items-center justify-center mb-6">
          <Ionicons name="cloud-outline" size={54} color={colors.accent} />
        </Surface>
        <Text
          accessibilityRole="header"
          className="text-center"
          style={{ color: colors.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.6, lineHeight: 34 }}
        >
          {t('onboarding.everyday.storageTitle', { defaultValue: 'Where should your notes be kept?' })}
        </Text>
        <Text className="text-base text-center leading-6 mt-3" style={{ color: colors.textSecondary }}>
          {t('onboarding.everyday.storageBody', {
            defaultValue:
              'Your notes are stored in a free online account that you own, called a storage service. We recommend GitHub: it is free, private and takes about a minute to set up.',
          })}
        </Text>
      </View>

      <View className="mt-7 gap-3 self-center" style={{ width: '100%', maxWidth: 320 }}>
        <Button
          variant="primary"
          fullWidth
          testID="onboarding.button.connect-github"
          onPress={onContinueWithGitHub}
          disabled={isLoading}
          label={
            isLoading
              ? t('common.connecting', { defaultValue: 'Connecting...' })
              : t('onboarding.everyday.continueWithGitHub', { defaultValue: 'Continue with GitHub' })
          }
          leadingIcon={
            isLoading ? (
              <ActivityIndicator color={colors.accent} size={18} />
            ) : (
              <Ionicons name="logo-github" size={20} color={colors.accent} />
            )
          }
        />
        {error ? (
          <Text className="text-[13px] text-center" style={{ color: '#FF3B30' }}>
            {error}
          </Text>
        ) : null}
        <Button
          variant="outline"
          fullWidth
          testID="onboarding.button.create-github-account"
          onPress={() => void Linking.openURL(GITHUB_SIGNUP_URL).catch(() => undefined)}
          label={t('onboarding.everyday.createAccount', { defaultValue: 'Create a free GitHub account' })}
        />
        <Button
          variant="ghost"
          fullWidth
          testID="onboarding.button.use-another-service"
          onPress={onUseAnotherService}
          label={t('onboarding.everyday.useAnotherService', { defaultValue: 'Use GitLab, Gitea or another service' })}
        />
        <Button
          variant="ghost"
          fullWidth
          testID="onboarding.button.guide-where-to-store"
          onPress={() => openGuide('where-to-store-your-notes')}
          label={t('onboarding.everyday.helpMeChoose', { defaultValue: 'Not sure? Help me choose' })}
          leadingIcon={<Ionicons name="book-outline" size={16} color={colors.accent} />}
        />
      </View>
    </View>
  );
}
