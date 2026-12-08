import React from 'react';
import { View, Text } from 'react-native';
import { GroupRow, Chip } from '../ui';
import { HapticService } from '../../utils/haptics';
import { useTranslation } from 'react-i18next';
import { usePreviewSpacingStore } from '../../stores/previewSpacingStore';
import { PREVIEW_SPACINGS } from '../../utils/previewSpacing';
import { settingsStyles as styles } from './settingsStyles';

interface PreviewSpacingRowProps {
  colors: { text: string; textSecondary: string };
}

export function PreviewSpacingRow({ colors }: PreviewSpacingRowProps) {
  const { t } = useTranslation();
  const spacing = usePreviewSpacingStore((s) => s.spacing);
  const setSpacing = usePreviewSpacingStore((s) => s.setSpacing);

  return (
    <GroupRow testID="settings.row.preview-spacing">
      <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.previewSpacing')}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{t('settings.previewSpacingHint')}</Text>
      <View className="flex-row flex-wrap gap-2 mt-2">
        {PREVIEW_SPACINGS.map((option) => (
          <Chip
            key={option}
            testID={`settings.chip.preview-spacing-${option}`}
            label={t(`settings.previewSpacing_${option}`)}
            active={option === spacing}
            onPress={() => {
              HapticService.selection();
              void setSpacing(option);
            }}
          />
        ))}
      </View>
    </GroupRow>
  );
}
