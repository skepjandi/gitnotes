import React, { useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { Note } from '../models/Note';
import { NOTE_COLORS } from '../theme/tokens';
import { useResponsive } from '../hooks/useResponsive';
import { stripPreview } from '../utils/notePreview';
import { useTheme } from '../contexts/ThemeContext';
import { getChecklistProgress, hasChecklists } from '../utils/checklist';
import { useNoteTags } from '../hooks/useNoteTags';
import { TagChips } from './TagChips';
import { getNoteDisplayParts } from '../utils/noteDisplay';

interface NoteCardProps {
  note: Note;
  onPress: (note: Note) => void;
  onLongPress?: (note: Note) => void;
  compact?: boolean;
  highlighted?: boolean;
  variant?: 'default' | 'card';
  isOffline?: boolean;
  isCached?: boolean;
  onTagPress?: (tag: string) => void;
  onFolderPress?: (note: Note, folder: string) => void;
}

function NoteCardImpl({
  note,
  onPress,
  onLongPress,
  compact = false,
  highlighted = false,
  variant = 'default',
  isOffline = false,
  isCached = true,
  onTagPress,
  onFolderPress,
}: NoteCardProps) {
  const { colors, isDark, style: themeStyle } = useTheme();
  const { isTablet } = useResponsive();
  const isNeoBrutalist = themeStyle === 'neo-brutalist';
  const isRetrofuturistic = themeStyle === 'retrofuturistic';
  const isCard = variant === 'card';
  const showCompact = isCard ? false : compact;
  const isOfflineUncached = isOffline && !isCached;
  const titleColor = isOfflineUncached ? colors.textSecondary : colors.text;
  const noteColorHex = note.color ? NOTE_COLORS[note.color as keyof typeof NOTE_COLORS] : undefined;
  const noteColorStyle = noteColorHex
    ? { borderColor: noteColorHex, borderWidth: 2 }
    : undefined;
  
  const checklistProgress = useMemo(() => {
    if (!hasChecklists(note.content)) return null;
    return getChecklistProgress(note.content);
  }, [note.content]);

  const { allTags: mergedTags } = useNoteTags(note.tags ?? [], note.content ?? '');

  const { name: displayName, folder } = useMemo(() => getNoteDisplayParts(note), [note]);
  const title = displayName || 'Untitled Note';
  const formattedDate = format(new Date(note.updatedAt), showCompact ? 'MMM d' : 'MMM d, yyyy');
  const noteFormat = (() => {
    const f = note.format ?? 'markdown';
    if (f === 'neorg') return '.norg';
    if (f === 'org') return '.org';
    if (f === 'pdf') return '.pdf';
    if (f === 'json') return '.json';
    return '.md';
  })();

  return (
    <TouchableOpacity
      testID={`note-card-${note.id}`}
      accessibilityLabel={`${title}, ${formattedDate}, ${noteFormat}`}
      accessibilityRole="button"
      // iOS does not expose buttons inside a button, such as the folder below.
      accessibilityActions={
        !showCompact && folder && onFolderPress ? [{ name: 'folder', label: `Show notes in ${folder}` }] : undefined
      }
      onAccessibilityAction={() => folder && onFolderPress?.(note, folder)}
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          ...(isNeoBrutalist
            ? {
                borderWidth: 2,
                borderColor: colors.border,
                shadowColor: colors.border,
                shadowOpacity: 1,
                shadowRadius: 0,
                shadowOffset: { width: 3, height: 3 },
              }
            : isRetrofuturistic
              ? {
                  borderWidth: 1.5,
                  borderColor: colors.accent,
                  shadowColor: colors.accent,
                  shadowOpacity: 0.9,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 0 },
                }
              : {
                  shadowColor: colors.shadow,
                  shadowOpacity: isDark ? 0 : 0.1,
                }),
          opacity: isOfflineUncached ? 0.5 : 1,
        },
        showCompact && styles.cardCompact,
        isCard && styles.cardVariant,
        isTablet && styles.cardTablet,
        noteColorStyle,
        highlighted && { borderWidth: 2, borderColor: colors.primary },
      ]}
      onPress={() => onPress(note)}
      onLongPress={() => onLongPress?.(note)}
      activeOpacity={0.7}
    >
      {note.isPinned && (
        <View style={[styles.pinIndicator, { backgroundColor: colors.primary }]}>
          <Ionicons name="pin" size={12} color="#fff" />
        </View>
      )}
      <View style={styles.header}>
        <Text
          style={[styles.title, { color: titleColor }, showCompact && styles.titleCompact]}
          numberOfLines={showCompact ? 1 : 2}
        >
          {title}
        </Text>
        {!showCompact && folder && (
          <TouchableOpacity
            testID="note-card.button.folder"
            disabled={!onFolderPress}
            onPress={() => onFolderPress?.(note, folder)}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            accessibilityRole="button"
            accessibilityLabel={`Show notes in ${folder}`}
            style={[styles.folderChip, { borderColor: colors.border }]}
          >
            <Ionicons name="folder-outline" size={12} color={colors.textSecondary} />
            <Text style={[styles.repoText, { color: colors.textSecondary }]} numberOfLines={1}>
              {folder}
            </Text>
          </TouchableOpacity>
        )}
        {!showCompact && (
          <Text
            style={[styles.content, { color: colors.textSecondary }]}
            numberOfLines={isCard ? 3 : 2}
          >
            {note.format === 'pdf' ? 'PDF file' : (stripPreview(note.content, note.format) || 'No content')}
          </Text>
        )}
      </View>

      {!showCompact && checklistProgress && checklistProgress.total > 0 && (
        <View style={styles.checklistContainer}>
          <Ionicons
            name={checklistProgress.completed === checklistProgress.total ? 'checkmark-circle' : 'radio-button-off'}
            size={14}
            color={checklistProgress.completed === checklistProgress.total ? colors.primary : colors.textSecondary}
          />
          <Text style={[styles.checklistText, { color: colors.textSecondary }]}>
            {checklistProgress.completed}/{checklistProgress.total} tasks
          </Text>
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <Text style={[styles.date, { color: colors.textSecondary }]}>
            {format(new Date(note.updatedAt), showCompact ? 'MMM d' : 'MMM d, yyyy')}
          </Text>
          <View style={[styles.formatBadge, { backgroundColor: colors.primary + '18' }]}>
            <Text style={[styles.formatBadgeText, { color: colors.primary }]}>
              {(() => {
                const f = note.format ?? 'markdown';
                if (f === 'neorg') return '.norg';
                if (f === 'org') return '.org';
                if (f === 'pdf') return '.pdf';
                if (f === 'json') return '.json';
                return '.md';
              })()}
            </Text>
          </View>
        </View>
      </View>

      {!showCompact && mergedTags.length > 0 && (
        <View testID="notes-list-card.button.press-tag" style={styles.tagsRow}>
          <TagChips tags={mergedTags} onTagPress={onTagPress} />
        </View>
      )}

      {!showCompact && note.repo && (
        <View style={[styles.repoContainer, { borderTopColor: colors.border }]}> 
          {note.repo && (
            <View style={styles.repoItem}>
              <Ionicons name="cube-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.repoText, { color: colors.textSecondary }]}>{note.repo}</Text>
            </View>
          )}
        </View>
      )}
    </TouchableOpacity>
  );
}

const NoteCard = React.memo(NoteCardImpl);
export default NoteCard;

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    marginHorizontal: 16,
  },
  cardCompact: {
    padding: 12,
    marginVertical: 4,
    marginHorizontal: 0,
  },
  cardVariant: {
    padding: 20,
    marginVertical: 6,
    marginHorizontal: 0,
  },
  pinIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  titleCompact: {
    fontSize: 14,
    marginBottom: 0,
  },
  content: {
    fontSize: 14,
    lineHeight: 20,
  },
  checklistContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 8,
    gap: 6,
  },
  checklistText: {
    fontSize: 12,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  formatBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  formatBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  date: {
    fontSize: 12,
  },
  tagsRow: {
    marginTop: 8,
  },
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  tag: {
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
    marginLeft: 4,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
  },
  moreTagsText: {
    fontSize: 12,
    marginLeft: 4,
  },
  repoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexWrap: 'wrap',
  },
  folderChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    gap: 4,
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  repoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    marginBottom: 4,
    gap: 4,
  },
  repoText: {
    fontSize: 12,
  },
  branchText: {
    fontSize: 12,
  },
  cardTablet: {
    marginHorizontal: 4,
  },
});
