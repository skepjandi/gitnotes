import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useTokens } from '../../contexts/ThemeContext';

const ICON_SIZE = 20;

export interface ToastMessage {
  action: 'success' | 'error';
  title: string;
  description?: string;
  /** Milliseconds on screen. Errors stay longer by default. */
  duration?: number;
}

const useToastStore = create<{ toast: ToastMessage | null }>()(() => ({ toast: null }));

/** Shows a short message at the top of the screen, replacing the one before. */
export function showToast(toast: ToastMessage): void {
  useToastStore.setState({ toast });
}

/** Renders the messages of `showToast`. Mounted once, in App.tsx. */
export function ToastHost() {
  const toast = useToastStore((state) => state.toast);
  const { colors, radii, spacing, type } = useTokens();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => useToastStore.setState({ toast: null }),
      toast.duration ?? (toast.action === 'error' ? 6000 : 3000),
    );
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  const isError = toast.action === 'error';

  return (
    <View pointerEvents="box-none" style={[styles.root, { top: insets.top + spacing[2], paddingHorizontal: spacing[4] }]}>
      <Pressable
        testID="toast"
        accessibilityRole="alert"
        accessibilityLiveRegion={isError ? 'assertive' : 'polite'}
        onPress={() => useToastStore.setState({ toast: null })}
        style={[
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: isError ? colors.error : colors.border,
            borderRadius: radii.md,
            padding: spacing[3],
            gap: spacing[2],
          },
        ]}
      >
        <Ionicons
          name={isError ? 'alert-circle' : 'checkmark-circle'}
          size={ICON_SIZE}
          color={isError ? colors.error : colors.success}
        />
        <View style={styles.text}>
          <View style={styles.title}>
            <Text style={{ color: colors.text, fontSize: type.sm, fontWeight: '600' }}>{toast.title}</Text>
          </View>
          {toast.description ? (
            <Text style={{ color: colors.textSecondary, fontSize: type.xs, marginTop: 2 }} numberOfLines={4}>
              {toast.description}
            </Text>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1001, elevation: 11 },
  card: {
    flexDirection: 'row',
    maxWidth: 480,
    width: '100%',
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  text: { flex: 1 },
  title: { minHeight: ICON_SIZE, justifyContent: 'center' },
});
