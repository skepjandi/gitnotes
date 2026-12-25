import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Image, ImageLoadEventData } from 'expo-image';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../contexts/ThemeContext';
import { useRepoFile } from '../hooks/useRepoFile';
import { HapticService } from '../utils/haptics';
import { SafeAreaView } from '../components/ui/SafeAreaView';
import { useTranslation } from 'react-i18next';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const units = ['B', 'KB', 'MB', 'GB'];
  let v = bytes;
  let u = 0;
  while (v >= 1024 && u < units.length - 1) {
    v /= 1024;
    u++;
  }
  return `${v.toFixed(v >= 10 ? 0 : 1)} ${units[u]}`;
}

export default function ImageViewerScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'ImageViewer'>>();
  const { owner, repo, branch, path, title, size } = route.params;
  const { colors } = useTheme();

  const { uri: localUri, error: loadError } = useRepoFile({ owner, repo, branch, path });
  const [renderError, setRenderError] = useState<string | null>(null);
  const error = loadError ?? renderError;
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(null);

  const fileName = useMemo(() => path.split('/').pop() ?? path, [path]);

  const metaLine = [
    formatBytes(size),
    dimensions ? `${dimensions.width}×${dimensions.height}` : null,
    branch ?? 'main',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <SafeAreaView edges={['top']} className="flex-1" style={{ backgroundColor: colors.background }}>
      <View
        className="flex-row items-center px-2 py-2 border-b"
        style={{ borderBottomWidth: 0.5, borderBottomColor: colors.border, backgroundColor: colors.surface }}
      >
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.back')}
          testID="image-viewer.icon-button.back"
          onPress={() => { HapticService.light(); navigation.goBack(); }}
          className="p-2 w-10"
        >
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>
        <View className="flex-1 px-1">
          <Text className="text-base font-semibold" style={{ color: colors.text }} numberOfLines={1}>
            {title || fileName}
          </Text>
          {metaLine ? (
            <Text className="text-xs mt-0.5" style={{ color: colors.textSecondary }} numberOfLines={1}>
              {metaLine}
            </Text>
          ) : null}
        </View>
        <View className="p-2 w-10" />
      </View>

      {error ? (
        <View className="flex-1 items-center justify-center p-6 gap-3">
          <Ionicons name="alert-circle-outline" size={48} color={colors.error} />
          <Text className="text-sm text-center" style={{ color: colors.error }}>{error}</Text>
        </View>
      ) : !localUri ? (
        <View className="flex-1 items-center justify-center p-6 gap-3">
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          maximumZoomScale={4}
          minimumZoomScale={1}
          centerContent
          className="flex-1"
          contentContainerClassName="flex-grow items-center justify-center"
        >
          <Image
            source={{ uri: localUri }}
            style={{ width: '100%', aspectRatio: dimensions ? dimensions.width / dimensions.height : 1 }}
            contentFit="contain"
            accessibilityLabel={title || fileName}
            onError={({ error: message }) => setRenderError(message)}
            onLoad={(e: ImageLoadEventData) => {
              if (e.source) {
                setDimensions({ width: e.source.width, height: e.source.height });
              }
            }}
          />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
