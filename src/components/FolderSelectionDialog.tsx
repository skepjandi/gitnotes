import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  Platform,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Folder } from '../models/Folder';
import { useTheme } from '../contexts/ThemeContext';
import { useFolders } from '../contexts/FolderContext';
import { HapticService } from '../utils/haptics';
import { Modal } from './ui';
import { useTranslation } from 'react-i18next';

interface FolderSelectionDialogProps {
  visible: boolean;
  /** `null` selects the top of the repository, `undefined` nothing. */
  selectedFolderId: string | null | undefined;
  onSelect: (folder: Folder | null) => void;
  onClose: () => void;
  additionalFolders?: Folder[];
}

export default function FolderSelectionDialog({
  visible,
  selectedFolderId,
  onSelect,
  onClose,
  additionalFolders = [],
}: FolderSelectionDialogProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { folders: localFolders, createFolder } = useFolders();
  const [isCreateMode, setIsCreateMode] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedParentId, setSelectedParentId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());

  const folders = useMemo(
    () => {
      const mergedByPath = new Map<string, Folder>();
      [...localFolders, ...additionalFolders].forEach((folder) => {
        if (!mergedByPath.has(folder.path)) mergedByPath.set(folder.path, folder);
      });
      // Folders made in the app and those of the repository use different ids, the path connects them.
      return Array.from(mergedByPath.values())
        .map((folder) => ({
          ...folder,
          parentId: mergedByPath.get(folder.path.slice(0, folder.path.lastIndexOf('/')))?.id ?? null,
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    [localFolders, additionalFolders]
  );

  const rootFolders = useMemo(
    () => folders.filter((f) => f.parentId === null),
    [folders]
  );

  const childrenByParent = useMemo(() => {
    const map = new Map<string, Folder[]>();
    folders.forEach((f) => {
      const key = f.parentId ?? '__root__';
      const arr = map.get(key);
      if (arr) arr.push(f);
      else map.set(key, [f]);
    });
    return map;
  }, [folders]);

  const getChildFolders = useCallback(
    (parentId: string | null): Folder[] => {
      return childrenByParent.get(parentId ?? '__root__') ?? [];
    },
    [childrenByParent]
  );

  useEffect(() => {
    if (!visible) return;
    if (!selectedFolderId) return;
    const byId = new Map(folders.map((f) => [f.id, f]));
    const ancestors = new Set<string>();
    let cur = byId.get(selectedFolderId);
    while (cur && cur.parentId) {
      ancestors.add(cur.parentId);
      cur = byId.get(cur.parentId);
    }
    if (ancestors.size === 0) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      ancestors.forEach((id) => next.add(id));
      return next;
    });
  }, [visible, selectedFolderId, folders]);

  const toggleExpand = useCallback((id: string) => {
    HapticService.light();
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const expandAll = useCallback(() => {
    HapticService.light();
    setExpanded(new Set(folders.filter((f) => getChildFolders(f.id).length > 0).map((f) => f.id)));
  }, [folders, getChildFolders]);

  const collapseAll = useCallback(() => {
    HapticService.light();
    setExpanded(new Set());
  }, []);

  const handleSelect = useCallback(
    (folder: Folder | null) => {
      HapticService.light();
      onSelect(folder);
      onClose();
    },
    [onSelect, onClose]
  );

  const handleCreateFolder = useCallback(async () => {
    if (!newFolderName.trim()) {
      Alert.alert('Error', 'Please enter a folder name');
      return;
    }

    HapticService.medium();
    setIsSubmitting(true);
    try {
      const folder = await createFolder({
        name: newFolderName.trim(),
        parentId: selectedParentId,
        parentPath: folders.find((parent) => parent.id === selectedParentId)?.path,
      });
      if (folder) {
        setNewFolderName('');
        setSelectedParentId(null);
        setIsCreateMode(false);
        HapticService.success();
      } else {
        Alert.alert('Error', 'Failed to create folder — please try again');
      }
    } catch {
      HapticService.error();
      Alert.alert('Error', 'Failed to create folder');
    } finally {
      setIsSubmitting(false);
    }
  }, [newFolderName, selectedParentId, folders, createFolder]);

  const toggleCreateMode = useCallback(() => {
    HapticService.light();
    setIsCreateMode(!isCreateMode);
    if (!isCreateMode) {
      setNewFolderName('');
      setSelectedParentId(null);
    }
  }, [isCreateMode]);

  const renderFolderItem = useCallback(
    (folder: Folder, level: number = 0): React.ReactElement => {
      const children = getChildFolders(folder.id);
      const hasChildren = children.length > 0;
      const isSelected = selectedFolderId === folder.id;
      const isExpanded = expanded.has(folder.id);

      return (
        <View key={folder.id}>
          <View
            style={[
              styles.folderRow,
              { backgroundColor: isSelected ? colors.primary + '20' : 'transparent' },
              { paddingLeft: 8 + level * 16 },
            ]}
          >
            <TouchableOpacity accessibilityRole="button" accessibilityLabel={isExpanded ? t('a11y.collapse') : t('a11y.expand')}
              onPress={() => hasChildren && toggleExpand(folder.id)}
              hitSlop={8}
              style={styles.chevronButton}
              activeOpacity={hasChildren ? 0.6 : 1}
            >
              {hasChildren ? (
                <Ionicons
                  name={isExpanded ? 'chevron-down' : 'chevron-forward'}
                  size={16}
                  color={colors.textSecondary}
                />
              ) : (
                <View style={styles.chevronSpacer} />
              )}
            </TouchableOpacity>
            <TouchableOpacity
              testID="folder-selection.button.select"
              style={styles.folderRowMain}
              onPress={() => handleSelect(folder)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={hasChildren && isExpanded ? 'folder-open' : 'folder'}
                size={20}
                color={isSelected ? colors.primary : colors.textSecondary}
                style={styles.folderIcon}
              />
              <Text
                style={[
                  styles.folderName,
                  { color: isSelected ? colors.primary : colors.text },
                ]}
                numberOfLines={1}
              >
                {folder.name}
              </Text>
              {hasChildren && (
                <Text style={[styles.childCount, { color: colors.textSecondary }]}>
                  {children.length}
                </Text>
              )}
            </TouchableOpacity>
          </View>
          {isExpanded && children.map((child) => renderFolderItem(child, level + 1))}
        </View>
      );
    },
    [getChildFolders, selectedFolderId, colors, handleSelect, expanded, toggleExpand]
  );

  return (
    <Modal
      visible={visible}
      onRequestClose={onClose}
      fullWidth
      contentStyle={styles.modalContent}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top', 'left', 'right']}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}> 
          <View style={styles.headerSide}>
            <TouchableOpacity testID="folder-selection.button.close" onPress={onClose} hitSlop={8} style={styles.headerActionButton}>
              <Text style={[styles.headerButton, { color: colors.primary }]}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <Text
            style={[
              styles.headerTitle,
              { color: colors.text, paddingTop: Platform.OS === 'android' ? Math.max(insets.top * 0.2, 0) : 0 },
            ]}
            numberOfLines={1}
          >
            Select Folder
          </Text>
          <View style={styles.headerSideRight}>
             <TouchableOpacity accessibilityRole="button" accessibilityLabel={isCreateMode ? t('common.cancel') : t('a11y.newFolder')}
               testID="folder-selection.button.create"
               onPress={toggleCreateMode}
               hitSlop={8}
               style={styles.headerActionButton}
             >
            <Ionicons
              name={isCreateMode ? 'close' : 'add'}
              size={24}
              color={colors.primary}
            />
            </TouchableOpacity>
          </View>
        </View>

         {isCreateMode && (
           <View style={[styles.createContainer, { backgroundColor: colors.surface }]}>
             <Text style={[styles.parentLabel, { color: colors.textSecondary }]}>Create inside</Text>
             <ScrollView
               horizontal
               showsHorizontalScrollIndicator={false}
               keyboardShouldPersistTaps="handled"
               contentContainerStyle={styles.parentList}
             >
               <TouchableOpacity
                 testID="folder-selection.button.parent.root"
                 style={[
                   styles.parentButton,
                   { borderColor: selectedParentId === null ? colors.primary : colors.border },
                 ]}
                 onPress={() => setSelectedParentId(null)}
               >
                 <Text style={{ color: selectedParentId === null ? colors.primary : colors.text }}>
                   Root
                 </Text>
               </TouchableOpacity>
               {folders.map((folder) => (
                 <TouchableOpacity
                   key={folder.id}
                   testID={`folder-selection.button.parent.${folder.id}`}
                   style={[
                     styles.parentButton,
                     { borderColor: selectedParentId === folder.id ? colors.primary : colors.border },
                   ]}
                   onPress={() => setSelectedParentId(folder.id)}
                 >
                   <Text style={{ color: selectedParentId === folder.id ? colors.primary : colors.text }}>
                     {folder.path}
                   </Text>
                 </TouchableOpacity>
               ))}
             </ScrollView>
             <TextInput
              style={[styles.input, { backgroundColor: colors.surfaceSecondary, color: colors.text }]}
              placeholder="Folder name"
              placeholderTextColor={colors.textSecondary}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              maxLength={50}
            />
            <TouchableOpacity
              style={[
                styles.createButton,
                { backgroundColor: colors.primary, opacity: isSubmitting ? 0.7 : 1 },
              ]}
              onPress={handleCreateFolder}
              disabled={!newFolderName.trim() || isSubmitting}
            >
              {isSubmitting ? <ActivityIndicator size="small" color="#fff" /> : null}
              <Text style={styles.createButtonText}>Create</Text>
            </TouchableOpacity>
          </View>
        )}

        <ScrollView
          style={styles.listContainer}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
        >
          <TouchableOpacity
            style={[
              styles.folderItem,
              { backgroundColor: selectedFolderId === null ? colors.primary + '20' : 'transparent' },
            ]}
            onPress={() => handleSelect(null)}
            activeOpacity={0.7}
          >
            <Ionicons
              name="home"
              size={20}
              color={selectedFolderId === null ? colors.primary : colors.textSecondary}
              style={styles.folderIcon}
            />
            <Text
              style={[
                styles.folderName,
                { color: selectedFolderId === null ? colors.primary : colors.text },
              ]}
            >
              All Notes (Root)
            </Text>
          </TouchableOpacity>

          {rootFolders.length > 0 && (
            <View style={styles.treeActionsRow}>
              <TouchableOpacity onPress={expandAll} hitSlop={6} style={styles.treeActionBtn}>
                <Ionicons name="chevron-down" size={12} color={colors.primary} />
                <Text style={[styles.treeActionText, { color: colors.primary }]}>Expand all</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={collapseAll} hitSlop={6} style={styles.treeActionBtn}>
                <Ionicons name="chevron-forward" size={12} color={colors.primary} />
                <Text style={[styles.treeActionText, { color: colors.primary }]}>Collapse all</Text>
              </TouchableOpacity>
            </View>
          )}

          {rootFolders.map((folder) => renderFolderItem(folder))}

          {folders.length === 0 && (
            <View style={styles.emptyContainer}>
              <Ionicons name="folder-open-outline" size={48} color={colors.textSecondary} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No folders yet
              </Text>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                Tap + to create your first folder
              </Text>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContent: {
    padding: 0,
    width: '100%',
    height: '90%',
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    minHeight: 56,
  },
  headerSide: {
    width: 72,
    justifyContent: 'center',
  },
  headerSideRight: {
    width: 72,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  headerActionButton: {
    minHeight: 32,
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
  },
  headerButton: {
    fontSize: 16,
  },
  createContainer: {
    padding: 16,
    gap: 12,
  },
  parentLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  parentList: {
    gap: 8,
    paddingBottom: 4,
  },
  parentButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  input: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 16,
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  createButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingTop: 8,
    paddingBottom: 24,
  },
  folderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 16,
  },
  folderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 16,
  },
  folderRowMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  chevronButton: {
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronSpacer: {
    width: 16,
    height: 16,
  },
  folderIcon: {
    marginRight: 12,
  },
  folderName: {
    fontSize: 16,
    flex: 1,
  },
  childCount: {
    fontSize: 12,
    marginLeft: 8,
  },
  treeActionsRow: {
    flexDirection: 'row',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  treeActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  treeActionText: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 4,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
});
