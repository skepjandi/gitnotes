import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { Button, Surface } from '../ui';
import { SafeAreaView } from '../ui/SafeAreaView';
import type { IoniconName } from './TourPage';

export type OnboardingAudience = 'everyday' | 'technical';

interface AudienceOption {
  readonly id: OnboardingAudience;
  readonly icon: IoniconName;
  readonly titleKey: string;
  readonly titleDefault: string;
  readonly bodyKey: string;
  readonly bodyDefault: string;
}

const OPTIONS: readonly AudienceOption[] = [
  {
    id: 'everyday',
    icon: 'happy-outline',
    titleKey: 'onboarding.audience.everydayTitle',
    titleDefault: 'No, I\u2019m new to this',
    bodyKey: 'onboarding.audience.everydayBody',
    bodyDefault:
      'We\u2019ll explain every step in plain words, with no jargon, and show you how to get set up from scratch.',
  },
  {
    id: 'technical',
    icon: 'code-slash-outline',
    titleKey: 'onboarding.audience.technicalTitle',
    titleDefault: 'Yes, I know Git',
    bodyKey: 'onboarding.audience.technicalBody',
    bodyDefault:
      'I\u2019m comfortable with repositories, commits and access tokens. Keep it short and use the proper terms.',
  },
];

interface AudiencePickerProps {
  readonly onPick: (audience: OnboardingAudience) => void;
  readonly onSkip: () => void;
}

/** First onboarding screen: decides which onboarding and which wording the app uses. */
export function AudiencePicker({ onPick, onSkip }: AudiencePickerProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: colors.background }} edges={['top', 'bottom']}>
      <View className="flex-row items-center justify-end px-5 pt-2.5" style={{ minHeight: 48 }}>
        <Button
          variant="ghost"
          label={t('onboarding.audience.skip', { defaultValue: 'Skip' })}
          testID="onboarding.audience.skip"
          onPress={onSkip}
        />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 32 }}
        testID="onboarding.page.audience"
      >
        <Text
          accessibilityRole="header"
          className="text-center"
          style={{ color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.6, lineHeight: 36 }}
        >
          {t('onboarding.audience.title', { defaultValue: 'Are you a technical user?' })}
        </Text>
        <Text className="text-base text-center leading-6 mt-3" style={{ color: colors.textSecondary }}>
          {t('onboarding.audience.subtitle', {
            defaultValue: 'This decides how much we explain. Both options give you the same app.',
          })}
        </Text>

        <View className="mt-8 gap-4">
          {OPTIONS.map((option) => (
            <TouchableOpacity
              key={option.id}
              testID={`onboarding.audience.${option.id}`}
              accessibilityRole="button"
              accessibilityLabel={t(option.titleKey, { defaultValue: option.titleDefault })}
              onPress={() => onPick(option.id)}
              activeOpacity={0.85}
            >
              <Surface elevation="raised" radius="lg" style={{ padding: 18 }}>
                <View className="flex-row items-center gap-4">
                  <View
                    className="items-center justify-center rounded-full"
                    style={{ width: 48, height: 48, backgroundColor: `${colors.accent}1A` }}
                  >
                    <Ionicons name={option.icon} size={26} color={colors.accent} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>
                      {t(option.titleKey, { defaultValue: option.titleDefault })}
                    </Text>
                    <Text className="mt-1 leading-5" style={{ color: colors.textSecondary, fontSize: 14 }}>
                      {t(option.bodyKey, { defaultValue: option.bodyDefault })}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </View>
              </Surface>
            </TouchableOpacity>
          ))}
        </View>

        <Text className="text-center text-xs mt-6" style={{ color: colors.textSecondary }}>
          {t('onboarding.audience.changeLater', {
            defaultValue: 'You can switch any time in Settings \u2192 Plain language.',
          })}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
