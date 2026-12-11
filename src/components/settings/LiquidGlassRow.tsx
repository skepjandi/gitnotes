import React from 'react';
import { Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { GroupRow, Toggle } from '../ui';
import { HapticService } from '../../utils/haptics';
import { useGlassPreference, useGlassStore } from '../../stores/glassStore';
import { settingsStyles as styles } from './settingsStyles';

interface LiquidGlassRowProps {
  colors: { text: string; textSecondary: string };
}

export function LiquidGlassRow({ colors }: LiquidGlassRowProps) {
  const { t } = useTranslation();
  const enabled = useGlassPreference();
  const setEnabled = useGlassStore((s) => s.setEnabled);

  return (
    <GroupRow
      testID="settings.row.liquid-glass"
      trailing={
        <Toggle
          testID="settings.toggle.liquid-glass"
          accessibilityRole="switch"
          accessibilityLabel={t('settings.liquidGlass')}
          value={enabled}
          onValueChange={(value) => {
            HapticService.selection();
            void setEnabled(value);
          }}
        />
      }
    >
      <Text style={[styles.settingLabel, { color: colors.text }]}>{t('settings.liquidGlass')}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{t('settings.liquidGlassHint')}</Text>
    </GroupRow>
  );
}
