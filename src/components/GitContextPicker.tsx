import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LastUsedRepoService } from '../services/LastUsedRepoService';
import { LastSelectionPreferenceService, SelectionEntityType } from '../services/LastSelectionPreferenceService';
import { useRepos } from '../contexts/RepoContext';
import { useTheme } from '../contexts/ThemeContext';
import { HapticService } from '../utils/haptics';
import { Modal } from './ui';
import { useTranslation } from 'react-i18next';

interface GitContextPickerProps {
  repo?: string;
  entityType?: SelectionEntityType;
  /** `autoFilled` is set when the picker chose a default, not the user. */
  onRepoChange: (repo: string | undefined, autoFilled?: boolean) => void;
}

type SheetView = 'main' | 'repo';

export default function GitContextPicker({
  repo,
  entityType,
  onRepoChange,
}: GitContextPickerProps) {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);
  const [view, setView] = useState<SheetView>('main');
  const { repositories } = useRepos();
  const [repoSearch, setRepoSearch] = useState('');

  const { colors } = useTheme();

  const filteredRepos = useMemo(
    () =>
      repositories.filter(
        (r) =>
          !repoSearch.trim() ||
          r.name.toLowerCase().includes(repoSearch.toLowerCase()) ||
          r.path.toLowerCase().includes(repoSearch.toLowerCase()),
      ),
    [repositories, repoSearch],
  );

  const goToRepoView = useCallback(() => {
    setRepoSearch('');
    setView('repo');
  }, []);

  const openSheet = useCallback(() => {
    setView('main');
    setIsExpanded(true);
  }, []);

  const closeSheet = useCallback(() => {
    setIsExpanded(false);
    setView('main');
  }, []);

  const goBackToMain = useCallback(() => {
    setView('main');
  }, []);

  const handleClearContext = useCallback(() => {
    onRepoChange(undefined);
  }, [onRepoChange]);

  const handleRepoPick = useCallback(
    (path: string) => {
      HapticService.selection();
      onRepoChange(path);
      void LastUsedRepoService.set(path);
      if (entityType) {
        void LastSelectionPreferenceService.set(entityType, { repo: path });
      }
      setView('main');
    },
    [onRepoChange, entityType],
  );

  // Auto-fill the repo when opening this picker for a new note/canvas/etc.
  // Single repo: pick it. Multiple: pick whichever was last used. We only
  // run this once per mount and only when the parent didn't already
  // provide a repo, so re-picks and explicit clears stay sticky.
  const didAutoFillRef = useRef(false);
  useEffect(() => {
    if (didAutoFillRef.current) return;
    if (repo) {
      didAutoFillRef.current = true;
      return;
    }
    if (repositories.length === 0) return;
    didAutoFillRef.current = true;

    if (repositories.length === 1) {
      onRepoChange(repositories[0].path, true);
      void LastUsedRepoService.set(repositories[0].path);
      return;
    }

    void LastUsedRepoService.get().then((lastPath) => {
      if (!lastPath) return;
      const stillExists = repositories.some((r) => r.path === lastPath);
      if (stillExists) onRepoChange(lastPath, true);
    });
  }, [repo, repositories, onRepoChange]);

  const isListView = view !== 'main';
  const headerTitle =
    view === 'repo' ? 'Select Repository' : 'Git Context';

  return (
    <View>
      <TouchableOpacity
        testID="git-context-picker.button.open"
        accessibilityRole="button"
        style={[
          styles.triggerButton,
          { backgroundColor: colors.surface, borderColor: repo ? colors.primary : colors.border },
        ]}
        onPress={openSheet}
        activeOpacity={0.7}
      >
        <Ionicons name="git-branch" size={18} color={repo ? colors.primary : colors.textSecondary} />
        <Text
          style={[styles.triggerText, { color: repo ? colors.text : colors.textSecondary }]}
          numberOfLines={1}
        >
          {repo
            ? repo.split('/').pop()
            : repositories.length === 0
            ? 'None'
            : 'Select repository'}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
      </TouchableOpacity>

      <Modal
        visible={isExpanded}
        onRequestClose={closeSheet}
        bottomSheet
        contentStyle={isListView ? { height: '85%' } : undefined}
      >
        <SafeAreaView
          edges={['bottom']}
          style={isListView ? styles.sheetFill : styles.sheetAuto}
        >
            <View style={[styles.sheetHeader, { borderBottomColor: colors.border }]}>
              {isListView ? (
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.back')}
                  onPress={goBackToMain}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={styles.backButton}
                >
                  <Ionicons name="chevron-back" size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              ) : (
                <View style={styles.backButton} />
              )}
              <Text style={[styles.sheetTitle, { color: colors.text }]} numberOfLines={1}>
                {headerTitle}
              </Text>
              <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.close')}
                onPress={closeSheet}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {view === 'main' && (
              <View style={styles.content}>
                <TouchableOpacity testID="todo-editor.button.repo" accessibilityRole="button" style={styles.selector} onPress={goToRepoView}>
                  <Text style={[styles.selectorLabel, { color: colors.textSecondary }]}>Repository</Text>
                  <View style={[styles.selectorValue, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                    <Text
                      style={
                        repo
                          ? [styles.valueText, { color: colors.text }]
                          : [styles.placeholderText, { color: colors.textSecondary }]
                      }
                    >
                      {repo || 'Select repository'}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                  </View>
                </TouchableOpacity>

                <View testID="note-editor-form.picker.commit" />
                {repo && (
                  <TouchableOpacity style={styles.clearButton} accessibilityRole="button" onPress={handleClearContext}>
                    <Ionicons name="trash-outline" size={16} color={colors.error} />
                    <Text style={[styles.clearButtonText, { color: colors.error }]}>Clear Git Context</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}

            {view === 'repo' && (
              <>
                <View style={[styles.searchRow, { borderBottomColor: colors.border }]}>
                  <Ionicons name="search" size={16} color={colors.textSecondary} />
                  <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder="Search repositories…"
                    placeholderTextColor={colors.textSecondary}
                    value={repoSearch}
                    onChangeText={setRepoSearch}
                    autoCorrect={false}
                    autoCapitalize="none"
                  />
                  {repoSearch.length > 0 && (
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={() => setRepoSearch('')}>
                      <Ionicons name="close-circle" size={16} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
                {filteredRepos.length === 0 ? (
                  <View style={styles.emptyState}>
                    <Text style={[styles.emptyText, { color: colors.text }]}>
                      {repositories.length === 0 ? 'No repositories added yet' : 'No matches'}
                    </Text>
                    {repositories.length === 0 && (
                      <Text style={[styles.emptySubtext, { color: colors.textSecondary }]}>
                        Add repositories in Settings
                      </Text>
                    )}
                  </View>
                ) : (
                  <FlatList
                    data={filteredRepos}
                    keyExtractor={(item) => item.id}
                    keyboardShouldPersistTaps="handled"
                    style={styles.list}
                    contentContainerStyle={styles.listContent}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        testID="git-context-picker.picker.pick"
                        accessibilityRole="button"
                        style={[styles.listItem, { borderBottomColor: colors.border }]}
                        onPress={() => handleRepoPick(item.path)}
                      >
                        <Ionicons name="folder" size={20} color={colors.primary} />
                        <View style={styles.listItemInfo}>
                          <Text style={[styles.listItemText, { color: colors.text }]}>{item.name}</Text>
                          <Text
                            style={[styles.listItemSub, { color: colors.textSecondary }]}
                            numberOfLines={1}
                          >
                            {item.path}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                )}
              </>
            )}

        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  triggerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  triggerText: {
    fontSize: 16,
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 32,
  },
  selector: {
    marginBottom: 8,
  },
  selectorLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  selectorValue: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  valueText: {
    fontSize: 16,
    flex: 1,
  },
  placeholderText: {
    fontSize: 16,
    flex: 1,
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginTop: 4,
    gap: 4,
  },
  clearButtonText: {
    fontSize: 14,
  },
  sheetFill: {
    flex: 1,
    paddingBottom: 8,
  },
  sheetAuto: {
    paddingBottom: 8,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 16,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    gap: 8,
  },
  sheetTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  backButton: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 4,
  },
  emptyState: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 14,
    textAlign: 'center',
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  listItemInfo: {
    flex: 1,
  },
  listItemText: {
    fontSize: 16,
  },
  listItemSub: {
    fontSize: 12,
    marginTop: 2,
  },
});
