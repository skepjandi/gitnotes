import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { HapticService } from '../../utils/haptics';
import { Modal } from '../ui';
import type { TocEntry } from './editorShared';
import { useTranslation } from 'react-i18next';

interface TocSheetColors {
  primary: string;
  text: string;
  textSecondary: string;
}

interface TocSheetProps {
  visible: boolean;
  entries: TocEntry[];
  colors: TocSheetColors;
  emptyLabel: string;
  entryTestID: string;
  onClose: () => void;
  onSelect: (entry: TocEntry) => void;
}

export function TocSheet({ visible, entries, colors, emptyLabel, entryTestID, onClose, onSelect }: TocSheetProps) {
  const { t } = useTranslation();
  return (
    <Modal visible={visible} onRequestClose={onClose} bottomSheet contentStyle={{ padding: 16, paddingBottom: 36 }}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Table of Contents</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="close" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>
      {entries.length === 0 ? (
        <Text style={{ color: colors.textSecondary, textAlign: 'center', paddingVertical: 24 }}>{emptyLabel}</Text>
      ) : (
        <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
          {entries.map((entry, index) => {
            const levelColors = [colors.primary, colors.primary + '99', colors.textSecondary + '66'];
            const barColor = levelColors[Math.min(entry.level - 1, 2)];
            const indent = (entry.level - 1) * 16;
            return (
              <TouchableOpacity
                key={`${entry.lineIndex}-${index}`}
                testID={entryTestID}
                onPress={() => {
                  HapticService.light();
                  onSelect(entry);
                }}
                style={[styles.row, { paddingLeft: 12 + indent }]}
              >
                <View style={[styles.levelBar, { backgroundColor: barColor }]} />
                <Text
                  style={[
                    styles.text,
                    {
                      color: colors.text,
                      fontWeight: entry.level <= 2 ? '600' : '400',
                      fontSize: entry.level === 1 ? 16 : entry.level === 2 ? 15 : 14,
                    },
                  ]}
                  numberOfLines={2}
                >
                  {entry.text}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(128,128,128,0.15)',
  },
  text: {
    fontSize: 14,
    flex: 1,
  },
  levelBar: {
    width: 3,
    height: 20,
    borderRadius: 1.5,
    marginRight: 8,
  },
});
