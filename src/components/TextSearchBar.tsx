import React from 'react';
import { View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import { useTranslation } from 'react-i18next';

export interface TextSearchBarProps {
  totalMatches: number;
  currentIndex: number;
  onSearch: (query: string) => void;
  onNavigate: (index: number) => void;
  onClose: () => void;
}

export function TextSearchBar({
  totalMatches,
  currentIndex,
  onSearch,
  onNavigate,
  onClose,
}: TextSearchBarProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const displayIndex = totalMatches === 0 ? 0 : currentIndex + 1;
  const matchCountText = `${displayIndex}/${totalMatches}`;

  return (
     <View testID="text-search-bar.search-bar.search" style={[styles.container, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <TextInput
        testID="text-search-bar.input.search"
        style={[styles.input, { color: colors.text }]}
        placeholder="Search..."
        placeholderTextColor={colors.textSecondary}
        onChangeText={onSearch}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <Text style={[styles.matchCount, { color: colors.textSecondary }]}>{matchCountText}</Text>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.previousMatch')}
        testID="search-prev"
        onPress={() => onNavigate(currentIndex - 1)}
        hitSlop={8}
      >
        <Ionicons name="chevron-up" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.nextMatch')}
        testID="search-next"
        onPress={() => onNavigate(currentIndex + 1)}
        hitSlop={8}
      >
        <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.close')}
        testID="search-close"
        onPress={onClose}
        hitSlop={8}
      >
        <Ionicons name="close" size={20} color={colors.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 4,
  },
  matchCount: {
    fontSize: 14,
    minWidth: 40,
    textAlign: 'center',
  },
});
