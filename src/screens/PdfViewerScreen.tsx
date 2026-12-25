import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../contexts/ThemeContext';
import { useRepoFile } from '../hooks/useRepoFile';
import { HapticService } from '../utils/haptics';
import { SafeAreaView } from '../components/ui/SafeAreaView';
import PdfViewer from '../components/PdfViewer';
import { useTranslation } from 'react-i18next';

const PDF_INVERT_STORAGE_KEY = '@gitnotes:pdf_invert';

export default function PdfViewerScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'PdfViewer'>>();
  const { owner, repo, branch, path, title } = route.params;
  const { colors } = useTheme();

  const { uri: localUri, error: loadError } = useRepoFile({ owner, repo, branch, path });
  const [renderError, setRenderError] = useState<string | null>(null);
  const error = loadError ?? renderError;
  const [inverted, setInverted] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(PDF_INVERT_STORAGE_KEY).then((v) => {
      if (v === '1') setInverted(true);
    });
  }, []);

  const toggleInvert = useCallback(() => {
    HapticService.light();
    setInverted((prev) => {
      const next = !prev;
      AsyncStorage.setItem(PDF_INVERT_STORAGE_KEY, next ? '1' : '0').catch(() => undefined);
      return next;
    });
  }, []);

  useEffect(() => setRenderError(null), [localUri]);

  const handleOpenExternal = async () => {
    if (!localUri) return;
    try {
      await Linking.openURL(localUri);
    } catch (error) {
      console.warn('Failed to open PDF externally:', error);
    }
  };

  return (
    <SafeAreaView edges={['top']} className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="flex-row items-center px-2 py-2 border-b border-border bg-surface"
        style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border, backgroundColor: colors.surface }}
      >
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.back')}
          testID="pdf-viewer.icon-button.back"
          onPress={() => { HapticService.light(); navigation.goBack(); }}
          className="p-2"
        >
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <Text className="flex-1 text-base font-semibold text-center mx-2" style={{ color: colors.text }} numberOfLines={1}>
          {title || path.split('/').pop()}
        </Text>
        <TouchableOpacity
          testID="pdf-viewer.icon-button.invert"
          onPress={toggleInvert}
          className="p-2"
          disabled={!localUri}
          accessibilityLabel={inverted ? 'Restore PDF colors' : 'Invert PDF colors'}
        >
          <Ionicons
            name={inverted ? 'sunny-outline' : 'contrast-outline'}
            size={22}
            color={localUri ? colors.primary : colors.textSecondary}
          />
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.openExternally')}
          testID="pdf-viewer.icon-button.open-external"
          onPress={handleOpenExternal}
          className="p-2"
          disabled={!localUri}
        >
          <Ionicons
            name="open-outline"
            size={22}
            color={localUri ? colors.primary : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {error ? (
        <View className="flex-1 items-center justify-center p-6">
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text className="mt-3 text-sm text-center" style={{ color: colors.error }}>{error}</Text>
        </View>
      ) : !localUri ? (
        <View className="flex-1 items-center justify-center p-6">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <PdfViewer
            uri={localUri}
            style={{ flex: 1, backgroundColor: colors.background }}
            onError={setRenderError}
          />
          {inverted ? (
            <View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: '#FFFFFF',
                mixBlendMode: 'difference',
              }}
            />
          ) : null}
        </View>
      )}
    </SafeAreaView>
  );
}
