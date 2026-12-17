import { Pressable, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTokens } from '../../contexts/ThemeContext';
import { openGuide, type GuideSlug } from '../../utils/guides';

interface GuideLinkProps {
  readonly slug: GuideSlug;
  /** Visible text for the link variant; also the accessibility label of the icon variant. */
  readonly label?: string;
  readonly variant?: 'link' | 'icon';
  readonly testID?: string;
}

/** Opens a beginner guide on gitnotes.org in the browser. */
export function GuideLink({ slug, label, variant = 'link', testID }: GuideLinkProps) {
  const { t } = useTranslation();
  const { colors } = useTokens();
  const text = label ?? t('guides.learnMore', { defaultValue: 'Learn more in the guide' });

  if (variant === 'icon') {
    return (
      <Pressable
        onPress={() => openGuide(slug)}
        hitSlop={8}
        accessibilityRole="link"
        accessibilityLabel={text}
        testID={testID}
      >
        <Ionicons name="help-circle-outline" size={22} color={colors.accent} />
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => openGuide(slug)}
      accessibilityRole="link"
      accessibilityLabel={text}
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 }}
    >
      <Ionicons name="book-outline" size={15} color={colors.accent} />
      <Text style={{ color: colors.accent, fontSize: 14, fontWeight: '600' }}>{text}</Text>
    </Pressable>
  );
}
