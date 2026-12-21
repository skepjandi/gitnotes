import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Group, GroupRow, Toggle } from '../ui';
import { HintIcon } from '../ui/HintIcon';
import { settingsStyles as styles } from './settingsStyles';
import { useLanguageStyleStore } from '../../stores/languageStyleStore';
import { openGuide } from '../../utils/guides';

interface Colors {
  text: string;
  textSecondary: string;
  accent: string;
  primary: string;
}

/** Switch between everyday wording and the original Git terms. */
export function PlainLanguageGroup({ colors }: { colors: Colors }) {
  const { t } = useTranslation();
  const plainLanguage = useLanguageStyleStore((s) => s.plainLanguage);
  const setPlainLanguage = useLanguageStyleStore((s) => s.setPlainLanguage);

  return (
    <Group title={t('settings.wording.title', { defaultValue: 'Wording' })} guide="glossary" testID="settings.group.wording">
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

/** Entry to the full guide index; each guide is also linked from the settings it explains. */
export function HelpGuidesGroup({ colors }: { colors: Colors }) {
  const { t } = useTranslation();

  return (
    <Group title={t('settings.helpGuides.title', { defaultValue: 'Help & guides' })}>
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
