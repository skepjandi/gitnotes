import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../contexts/ThemeContext';

interface BulkActionBarProps {
  count: number;
  onCancel: () => void;
  onDelete: () => void;
  bottomOffset: number;
  itemNoun: string;
  itemNounPlural?: string;
}

export function BulkActionBar({
  count,
  onCancel,
  onDelete,
  bottomOffset,
  itemNoun,
  itemNounPlural,
}: BulkActionBarProps) {
  const { colors, style: themeStyle } = useTheme();
  if (count === 0) return null;

  const noun = count === 1 ? itemNoun : itemNounPlural ?? `${itemNoun}s`;

  const isNeoBrutalist = themeStyle === 'neo-brutalist';
  const isRetrofuturistic = themeStyle === 'retrofuturistic';

  return (
    <View
      testID="bulk-action-bar.container"
      className="absolute left-3 right-3 flex-row items-center gap-3 py-3 px-3 rounded-sm"
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: isRetrofuturistic ? colors.accent : colors.border,
          bottom: bottomOffset,
          borderWidth: isNeoBrutalist ? 2 : isRetrofuturistic ? 1.5 : StyleSheet.hairlineWidth,
          ...(isNeoBrutalist
            ? {
                shadowColor: colors.border,
                shadowOpacity: 1,
                shadowRadius: 0,
                shadowOffset: { width: 3, height: 3 },
                elevation: 0,
              }
            : isRetrofuturistic
              ? {
                  shadowColor: colors.accent,
                  shadowOpacity: 0.9,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 0 },
                  elevation: 0,
                }
              : {
                  shadowColor: '#000',
                  shadowOpacity: 0.12,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                  elevation: 6,
                }),
        },
      ]}
    >
      <TouchableOpacity
        testID="bulk-action-bar.button.cancel"
        className="w-8 h-8 rounded-full items-center justify-center"
        onPress={onCancel}
        accessibilityLabel="Cancel selection"
      >
        <Ionicons name="close" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
      <Text className="flex-1 text-sm font-semibold" style={{ color: colors.text }} numberOfLines={1}>
        {count} {noun} selected
      </Text>
      <TouchableOpacity
        testID="bulk-action-bar.button.delete"
        className="flex-row items-center gap-1.5 px-4 py-2 rounded-sm"
        style={{ backgroundColor: colors.error }}
        onPress={onDelete}
        accessibilityLabel={`Delete ${count} ${noun}`}
      >
        <Ionicons name="trash" size={16} color="#FFFFFF" />
        <Text className="text-white text-sm font-semibold">Delete</Text>
      </TouchableOpacity>
    </View>
  );
}

export default BulkActionBar;
