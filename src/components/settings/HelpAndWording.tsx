import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Group, GroupRow, Toggle } from '../ui';
import { HintIcon } from '../ui/HintIcon';
import { settingsStyles as styles } from './settingsStyles';
import { useLanguageStyleStore } from '../../stores/languageStyleStore';
import { GUIDE_SLUGS, openGuide, type GuideSlug } from '../../utils/guides';

interface Colors {
  text: string;
  textSecondary: string;
  accent: string;
  primary: string;
}

const GUIDE_ICONS: Record<GuideSlug, keyof typeof Ionicons.glyphMap> = {
  'getting-started': 'rocket-outline',
  'where-to-store-your-notes': 'cloud-outline',
  'connect-your-account': 'link-outline',
  'saving-and-syncing': 'sync-outline',
  'fixing-clashes': 'git-compare-outline',
  'ai-assistant': 'chatbubble-ellipses-outline',
  'capture-and-organize': 'albums-outline',
  'publish-your-notes': 'globe-outline',
  glossary: 'book-outline',
};

const GUIDE_TITLES: Record<GuideSlug, string> = {
  'getting-started': 'Getting started',
  'where-to-store-your-notes': 'Where to store your notes',
  'connect-your-account': 'Connect your account',
  'saving-and-syncing': 'Saving and syncing',
  'fixing-clashes': 'Fixing clashes',
  'ai-assistant': 'AI assistant',
  'capture-and-organize': 'Capture and organize',
  'publish-your-notes': 'Publish your notes',
  glossary: 'Plain-English glossary',
};

/** Switch between everyday wording and the original Git terms. */
export function PlainLanguageGroup({ colors }: { colors: Colors }) {
  const { t } = useTranslation();
  const plainLanguage = useLanguageStyleStore((s) => s.plainLanguage);
  const setPlainLanguage = useLanguageStyleStore((s) => s.setPlainLanguage);

  return (
    <Group title={t('settings.wording.title', { defaultValue: 'Wording' })}>
      <GroupRow
        testID="settings.row.plain-language"
        trailing={
          <View className="flex-row items-center gap-3">
            <HintIcon hintKey="hints.settings.plainLanguage" testID="hint.plain-language" />
            <Toggle
              testID="settings.toggle.plain-language"
              value={plainLanguage}
              onValueChange={(next: boolean) => void setPlainLanguage(next)}
              accessibilityRole="switch"
              accessibilityLabel={t('settings.wording.plainLanguage', { defaultValue: 'Plain language' })}
            />
          </View>
        }
      >
        <Text style={[styles.settingLabel, { color: colors.text }]}>
          {t('settings.wording.plainLanguage', { defaultValue: 'Plain language' })}
        </Text>
        <Text style={[styles.settingValue, { color: colors.textSecondary, fontSize: 12, marginTop: 2 }]}>
          {t('settings.wording.plainLanguageDescription', {
            defaultValue: 'Use everyday words instead of Git terms such as commit, push and repository. English only.',
          })}
        </Text>
      </GroupRow>
    </Group>
  );
}

/** Links to the beginner guides on the website. */
export function HelpGuidesGroup({ colors }: { colors: Colors }) {
  const { t } = useTranslation();

  return (
    <Group title={t('settings.helpGuides.title', { defaultValue: 'Help & guides' })}>
      {GUIDE_SLUGS.map((slug) => (
        <GroupRow
          key={slug}
          testID={`settings.row.guide-${slug}`}
          onPress={() => openGuide(slug)}
          accessibilityRole="link"
          trailing={<Ionicons name="open-outline" size={18} color={colors.textSecondary} />}
        >
          <View className="flex-row items-center gap-3">
            <Ionicons name={GUIDE_ICONS[slug]} size={20} color={colors.textSecondary} />
            <Text style={[styles.settingLabel, { color: colors.text }]}>
              {t(`settings.helpGuides.items.${slug}`, { defaultValue: GUIDE_TITLES[slug] })}
            </Text>
          </View>
        </GroupRow>
      ))}
      <GroupRow
        testID="settings.row.guides-all"
        onPress={() => openGuide()}
        accessibilityRole="link"
        trailing={<Ionicons name="open-outline" size={18} color={colors.textSecondary} />}
      >
        <Text style={[styles.settingLabel, { color: colors.text }]}>
          {t('settings.helpGuides.browseAll', { defaultValue: 'Browse all guides' })}
        </Text>
      </GroupRow>
    </Group>
  );
}
