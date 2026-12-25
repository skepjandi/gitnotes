import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '@/components/ui/text';
import { Button, ButtonText } from '@/components/ui/Button';
import { FlatList } from '@/components/ui/flat-list';
import { File } from 'expo-file-system';
import { DiffLineList, previewLines } from './DiffLineList';
import * as GitEngine from '@/services/git/engine/GitEngine';
import type { FileDiff, FileStatus } from '@/services/git/engine/GitEngine';
import { GitFsService } from '@/services/git/GitFsService';
import type { RootStackParamList } from '@/navigation/types';
import { resolveStatusTone, STATUS_META, type SectionProps } from './exploreShared';
import { joinFileUri } from '@/utils/fileUri';
import { useTokens } from '@/contexts/ThemeContext';
import { useCheckoutSafety } from '@/contexts/CheckoutSafetyContext';


type NavigationProp = NativeStackNavigationProp<RootStackParamList>;

interface ChangesData {
  statuses: FileStatus[];
  diffs: Record<string, FileDiff>;
}

export function ChangesSection({ repo, active, onChanged, chromeTopInset = 0, onNavigate, branchInvalidationKey = 0 }: SectionProps) {
  const navigation = useNavigation<NavigationProp>();
  const { colors } = useTokens();
  const { isCheckingOut } = useCheckoutSafety();
  const [data, setData] = useState<ChangesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [notCloned, setNotCloned] = useState(false);
  const [busyPath, setBusyPath] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotCloned(false);
    try {
      const cloned = await GitFsService.isCloned({ repoPath: repo.path });
      if (!cloned) {
        setNotCloned(true);
        setLoading(false);
        return;
      }
      const [statuses, diffs] = await Promise.all([
        GitEngine.statuses(repo.localPath),
        GitEngine.diffAll(repo.localPath),
      ]);
      setData({
        statuses,
        diffs: Object.fromEntries(diffs.map((diff) => [diff.path, diff])),
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }, [repo.localPath, repo.path]);

  const branchAwareLoad = useCallback(async () => {
    await load();
  }, [load, branchInvalidationKey]);

  useEffect(() => {
    if (active) void branchAwareLoad();
  }, [active, branchAwareLoad, version]);

  useFocusEffect(
    useCallback(() => {
      if (active) void branchAwareLoad();
    }, [active, branchAwareLoad]),
  );

  const stageFile = useCallback(
    async (path: string) => {
      try {
        await GitEngine.stage(repo.localPath, [path]);
        onChanged();
        setVersion((value) => value + 1);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught));
      }
    },
    [repo.localPath, onChanged],
  );

  const stageAll = useCallback(async () => {
    if (!data?.statuses) return;
    const unstaged = data.statuses.filter((s) => !s.staged);
    if (unstaged.length === 0) return;
    try {
      await Promise.all(unstaged.map((s) => GitEngine.stage(repo.localPath, [s.path])));
      onChanged();
      setVersion((value) => value + 1);
      onNavigate?.('staging');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }, [data, repo.localPath, onChanged, onNavigate]);

  const discardFile = useCallback(
    async (path: string, status: string) => {
      setBusyPath(path);
      try {
        if (status === 'Untracked') {
          await new File(joinFileUri(repo.localPath, path)).delete();
        } else {
          await GitEngine.discardFiles(repo.localPath, [path]);
        }
        await load();
        onChanged();
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught));
      } finally {
        setBusyPath(null);
      }
    },
    [repo.localPath, onChanged, load],
  );

  const renderItem = useCallback(
    ({ item }: { item: FileStatus }) => {
      const meta = STATUS_META[item.status];
      const toneStyle = resolveStatusTone(colors, meta.tone);
      const diff = data?.diffs[item.path];
      return (
        <View className="mx-4 mb-3 rounded-sm p-3" style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }}>
          <Pressable
            onPress={() => navigation.navigate('ExploreDiff', { repoId: repo.id, path: item.path })}
            accessibilityRole="button"
            testID={`explore.change.${item.path}`}
          >
            <View className="flex-row items-center gap-2">
              <View className="rounded px-1.5 py-0.5" style={{ backgroundColor: toneStyle.bg }}>
                <Text className="text-xs font-semibold" style={{ color: toneStyle.fg }}>{meta.label}</Text>
              </View>
              <Text className="min-w-0 flex-1 text-sm font-semibold" style={{ color: colors.text }} numberOfLines={1}>
                {item.path}
              </Text>
              {diff && (
                <Text className="text-xs font-mono" style={{ color: colors.textSecondary }}>
                  <Text style={{ color: colors.success }}>+{diff.added}</Text>{' '}
                  <Text style={{ color: colors.error }}>−{diff.deleted}</Text>
                </Text>
              )}
            </View>
            {diff && !diff.isBinary && (diff.lines?.length ?? 0) > 0 && (
              <View className="mt-2">
                <DiffLineList lines={previewLines(diff.lines)} />
              </View>
            )}
            {diff?.isBinary && (
              <Text className="mt-1 text-xs" style={{ color: colors.textSecondary }}>binary file</Text>
            )}
          </Pressable>
          {!item.staged && (
            <View className="mt-2 flex-row justify-end gap-2">
              <Button
                size="sm"
                variant="danger"
                disabled={busyPath !== null || isCheckingOut}
                onPress={() => void discardFile(item.path, item.status)}
                testID={`explore.discard.${item.path}`}
                label={busyPath === item.path ? '…' : 'Discard'}
              />
              <Button size="sm" variant="outline" disabled={busyPath !== null || isCheckingOut} onPress={() => void stageFile(item.path)} label="Stage" />
            </View>
          )}
        </View>
      );
    },
    [data, navigation, repo.id, stageFile, discardFile, busyPath, isCheckingOut],
  );

  if (error) {
    return (
      <View className="absolute inset-0 items-center justify-center px-8 py-10 z-50" style={{ backgroundColor: colors.background + 'ee', paddingTop: chromeTopInset }}>
        <Ionicons name="warning-outline" size={36} color={colors.error} />
        <Text className="mt-2 text-center text-sm" style={{ color: colors.error }}>{error}</Text>
        <Button variant="outline" size="sm" className="mt-3" onPress={() => void load()}>
          <ButtonText>Retry</ButtonText>
        </Button>
      </View>
    );
  }

  if (notCloned) {
    return (
      <View className="items-center px-8 py-10" style={{ paddingTop: chromeTopInset }}>
        <Ionicons name="folder-outline" size={36} color={colors.textSecondary} />
        <Text className="mt-2 text-center text-sm font-semibold" style={{ color: colors.text }}>Clone required</Text>
        <Text className="mt-1 text-center text-xs" style={{ color: colors.textSecondary }}>
          This repository has not been cloned to this device yet.
        </Text>
      </View>
    );
  }

  return (
    <FlatList className="flex-1"
      data={data?.statuses ?? []}
      keyExtractor={(item) => item.path}
      renderItem={renderItem}
        contentContainerStyle={{ paddingTop: chromeTopInset, paddingBottom: 96 }}
      refreshControl={
        <RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor="transparent" colors={['transparent']} />
      }
      ListHeaderComponent={
        <View className="flex-row items-center justify-between px-4 pb-2">
          <Text className="text-xs" style={{ color: colors.textSecondary }} testID="explore.changes.count">
            {data ? `${data.statuses.length} changed file(s)` : 'Reading status…'}
          </Text>
          <View className="flex-row items-center gap-2">
            {data && data.statuses.some((s) => !s.staged) && (
              <Button size="xs" variant="outline" disabled={isCheckingOut} onPress={() => void stageAll()}>
                <ButtonText>Stage All</ButtonText>
              </Button>
            )}
            {loading && <ActivityIndicator size="small" color={colors.accent} />}
          </View>
        </View>
      }
        ListEmptyComponent={
          !loading ? (
            <View className="items-center justify-center py-16" testID="explore.changes.empty">
              <Ionicons name="checkmark-circle-outline" size={40} color={colors.accent} />
              <Text className="mt-2 text-center text-sm" style={{ color: colors.textSecondary }}>
                Working tree clean — no changes.
              </Text>
            </View>
          ) : undefined
        }
      testID="explore.changes.list"
    />
  );
}
