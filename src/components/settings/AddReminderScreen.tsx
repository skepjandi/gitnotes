import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native/datetimepicker';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../contexts/ThemeContext';
import { useNotes } from '../../contexts/NoteContext';
import { useRepos } from '../../contexts/RepoContext';
import {
  Button,
  Group,
  Modal,
  ScreenHeader,
  useScreenHeaderHeight,
} from '../ui';
import {
  type DayOfWeek,
  type ReminderCreateInput,
  type ReminderEntityType,
  type ReminderRepeat,
  DAY_OF_WEEK_OPTIONS,
} from '../../models/Reminder';
import { getNoteFolderPath } from '../../models/Note';
import { ReminderService } from '../../services/ReminderService';
import { NotePickerModal } from '../NotePickerModal';
import { showNotificationsOffAlert } from './notificationsOffAlert';
import type { RootStackParamList } from '../../navigation/types';

type Navigation = NativeStackNavigationProp<RootStackParamList>;
type Target = Omit<ReminderCreateInput, 'time' | 'repeat' | 'daysOfWeek'>;

interface PickerOption {
  key: string;
  label: string;
  detail?: string;
  target: Target;
}

const TARGET_OPTIONS: { value: ReminderEntityType; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'note', icon: 'document-outline' },
  { value: 'folder', icon: 'folder-outline' },
  { value: 'repo', icon: 'git-branch-outline' },
  { value: 'tag', icon: 'pricetag-outline' },
];

const REPEAT_OPTIONS: { value: ReminderRepeat; labelKey: string }[] = [
  { value: 'daily', labelKey: 'reminders.daily' },
  { value: 'weekly', labelKey: 'reminders.weekly' },
  { value: 'one-time', labelKey: 'reminders.oneTime' },
];

const PICKER_TEXT: Record<Exclude<ReminderEntityType, 'note'>, { title: string; empty: string }> = {
  folder: { title: 'reminders.pickFolder', empty: 'reminders.noFoldersYet' },
  repo: { title: 'reminders.pickRepo', empty: 'reminders.noReposYet' },
  tag: { title: 'reminders.tagPickerTitle', empty: 'reminders.noTagsYet' },
};

export function AddReminderScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<Navigation>();
  const { colors, isDark, tokens } = useTheme();
  const { spacing, type } = tokens;
  const insets = useSafeAreaInsets();
  const headerHeight = useScreenHeaderHeight();
  const { notes } = useNotes();
  const { repositories } = useRepos();

  const [target, setTarget] = useState<Target | null>(null);
  const [openPicker, setOpenPicker] = useState<ReminderEntityType | null>(null);
  const [selectedDays, setSelectedDays] = useState<DayOfWeek[]>(['monday']);
  const [selectedTime, setSelectedTime] = useState(new Date());
  const [repeat, setRepeat] = useState<ReminderRepeat>('weekly');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [submitState, setSubmitState] = useState<
    'idle' | 'saving' | 'added'
  >('idle');

  const pickerOptions = useMemo((): PickerOption[] => {
    const options = new Map<string, PickerOption>();
    if (openPicker === 'repo') {
      for (const { path, name } of repositories) {
        options.set(path, { key: path, label: name, detail: path, target: { entityType: 'repo', entityLabel: name, repoPath: path } });
      }
    } else if (openPicker === 'tag') {
      for (const tag of notes.flatMap((note) => note.tags ?? [])) {
        options.set(tag, { key: tag, label: `#${tag}`, target: { entityType: 'tag', entityLabel: tag, tag } });
      }
    } else if (openPicker === 'folder') {
      for (const note of notes) {
        const parts = (getNoteFolderPath(note) ?? '').split('/').filter(Boolean);
        parts.forEach((_, index) => {
          if (!note.repo) return;
          const folderPath = parts.slice(0, index + 1).join('/');
          const key = `${note.repo}:${folderPath}`;
          options.set(key, {
            key,
            label: folderPath,
            detail: repositories.length > 1 ? note.repo : undefined,
            target: { entityType: 'folder', entityLabel: folderPath, repoPath: note.repo, folderPath },
          });
        });
      }
    }
    return [...options.values()].sort((a, b) => a.key.localeCompare(b.key));
  }, [openPicker, notes, repositories]);

  const toggleDay = useCallback((day: DayOfWeek) => {
    setSelectedDays((prev) => {
      if (repeat === 'one-time') return [day];
      return prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day];
    });
  }, [repeat]);

  const handleRepeatChange = useCallback((next: ReminderRepeat) => {
    setRepeat(next);
    if (next === 'one-time') setSelectedDays((prev) => prev.slice(0, 1));
  }, []);

  const formatTime = (date: Date) =>
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  const handleNoteSelected = useCallback((noteId: string, title: string) => {
    setTarget({ entityType: 'note', entityLabel: title || t('common.untitled'), noteId });
    setOpenPicker(null);
  }, [t]);

  useEffect(() => {
    if (submitState !== 'added') return;
    const timer = setTimeout(() => {
      if (navigation.canGoBack()) navigation.goBack();
    }, 700);
    return () => clearTimeout(timer);
  }, [submitState, navigation]);

  const handleAdd = useCallback(async () => {
    if (submitState !== 'idle') return;
    if (!target) {
      Alert.alert(t('reminders.pickTarget'), t('reminders.pickTargetBody'));
      return;
    }
    if (selectedDays.length === 0 && repeat !== 'daily') {
      Alert.alert(t('reminders.pickDay'), t('reminders.pickDayBody'));
      return;
    }

    const time = [selectedTime.getHours(), selectedTime.getMinutes()]
      .map((part) => String(part).padStart(2, '0'))
      .join(':');

    setSubmitState('saving');
    const created = await ReminderService.create({ ...target, time, repeat, daysOfWeek: selectedDays });
    if (created) {
      setSubmitState('added');
    } else {
      setSubmitState('idle');
      showNotificationsOffAlert(t);
    }
  }, [submitState, target, selectedDays, selectedTime, repeat, t]);

  const showDaysRow = repeat !== 'daily';

  const timePicker = (
    <DateTimePicker
      value={selectedTime}
      mode="time"
      display="spinner"
      onChange={(_, date) => {
        // Android shows its own dialog, which closes itself.
        if (Platform.OS !== 'ios') setShowTimePicker(false);
        if (date) setSelectedTime(date);
      }}
      accentColor={colors.primary}
      themeVariant={isDark ? 'dark' : 'light'}
    />
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: colors.background }}
      edges={['bottom']}
    >
      <ScrollView
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: spacing[4],
          paddingTop: headerHeight + spacing[4],
          paddingBottom: insets.bottom + spacing[8],
          gap: spacing[4],
        }}
      >
        <Group title={t('reminders.targetTitle')}>
          <View style={{ padding: spacing[4], gap: spacing[3] }}>
            {TARGET_OPTIONS.map((opt) => {
              const isSelected = target?.entityType === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => setOpenPicker(opt.value)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing[3],
                    padding: spacing[4],
                    borderRadius: 16,
                    backgroundColor: isSelected
                      ? colors.primary + '16'
                      : colors.surfaceSecondary,
                    borderWidth: 1,
                    borderColor: isSelected ? colors.primary : colors.border,
                  }}
                >
                  <Ionicons
                    name={opt.icon}
                    size={24}
                    color={isSelected ? colors.primary : colors.textSecondary}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: isSelected ? colors.primary : colors.text,
                        fontSize: type.sm,
                        fontWeight: '600',
                      }}
                    >
                      {t(`reminders.${opt.value}`)}
                    </Text>
                    <Text
                      style={{
                        color: colors.textSecondary,
                        fontSize: type.xs,
                        marginTop: 2,
                      }}
                    >
                      {t(`reminders.${opt.value}Description`)}
                    </Text>
                  </View>
                  {isSelected ? (
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color={colors.primary}
                    />
                  ) : null}
                </TouchableOpacity>
              );
            })}

            {target && (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing[2],
                  backgroundColor: colors.primary + '16',
                  borderWidth: 1,
                  borderColor: colors.primary + '28',
                  paddingHorizontal: spacing[3],
                  paddingVertical: spacing[2],
                  borderRadius: 999,
                  alignSelf: 'flex-start',
                }}
              >
                <Ionicons
                  name={
                    TARGET_OPTIONS.find((o) => o.value === target.entityType)?.icon ??
                    'help-outline'
                  }
                  size={16}
                  color={colors.primary}
                />
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: type.sm,
                    fontWeight: '600',
                  }}
                  numberOfLines={1}
                >
                  {target.entityLabel}
                </Text>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('common.clear')} onPress={() => setTarget(null)} hitSlop={4}>
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.primary}
                  />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </Group>

        <Group title={t('reminders.scheduleTitle')}>
          <View
            style={{
              paddingHorizontal: spacing[4],
              paddingVertical: spacing[3],
              gap: spacing[3],
            }}
          >
            <View style={{ flexDirection: 'row', gap: spacing[1] }}>
              {REPEAT_OPTIONS.map(({ value, labelKey }) => {
                const isSelected = repeat === value;
                return (
                  <TouchableOpacity
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    onPress={() => handleRepeatChange(value)}
                    style={{
                      flex: 1,
                      paddingVertical: spacing[3],
                      borderRadius: 16,
                      alignItems: 'center',
                      backgroundColor: isSelected ? colors.primary : colors.surfaceSecondary,
                      borderWidth: 1,
                      borderColor: isSelected ? colors.primary : colors.border,
                    }}
                  >
                    <Text style={{ color: isSelected ? '#fff' : colors.text, fontSize: type.sm, fontWeight: '600' }}>
                      {t(labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {showDaysRow && (
              <View style={{ flexDirection: 'row', gap: spacing[1] }}>
                {DAY_OF_WEEK_OPTIONS.map((opt) => {
                  const isSelected = selectedDays.includes(opt.value);
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      accessibilityRole="button"
                      accessibilityLabel={opt.label}
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => toggleDay(opt.value)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        paddingVertical: spacing[2],
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isSelected
                          ? colors.primary
                          : colors.surfaceSecondary,
                        borderWidth: 1,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.border,
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: type.xs,
                          fontWeight: '600',
                          color: isSelected ? '#fff' : colors.text,
                        }}
                      >
                        {opt.short}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            <TouchableOpacity
              testID="add-reminder.button.time"
              accessibilityRole="button"
              onPress={() => setShowTimePicker(true)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: spacing[3],
                paddingVertical: spacing[3],
                minHeight: 48,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: 16,
                backgroundColor:
                  colors.surfaceSecondary,
              }}
            >
              <Text
                className="text-base"
                style={{ color: colors.text }}
              >
                {t('reminders.time')}
              </Text>
              <View className="flex-row items-center gap-1">
                <Text
                  className="text-base"
                  style={{ color: colors.textSecondary }}
                >
                  {formatTime(selectedTime)}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={20}
                  color={colors.textSecondary}
                />
              </View>
            </TouchableOpacity>
          </View>
        </Group>

        <Button
          onPress={handleAdd}
          disabled={submitState !== 'idle'}
          fullWidth
          style={{
            backgroundColor:
              submitState === 'added' ? '#22c55e' : colors.primary,
            opacity: submitState === 'saving' ? 0.85 : 1,
          }}
          textStyle={{ color: '#fff', fontWeight: '600' }}
          leadingIcon={
            submitState === 'saving' ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : submitState === 'added' ? (
              <Ionicons name="checkmark-circle" size={20} color="#fff" />
            ) : undefined
          }
          testID="add-reminder-submit"
        >
          {submitState === 'saving'
            ? t('reminders.saving')
            : submitState === 'added'
              ? t('reminders.saved')
              : t('reminders.save')}
        </Button>
      </ScrollView>

      <ScreenHeader
        title={t('reminders.title')}
        onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined}
      />

      {Platform.OS === 'ios' ? (
        <Modal
          visible={showTimePicker}
          onRequestClose={() => setShowTimePicker(false)}
          bottomSheet
          contentStyle={{ padding: 16, paddingBottom: 36 }}
        >
          <View className="flex-row justify-between items-center mb-4">
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>{t('reminders.selectTime')}</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setShowTimePicker(false)} hitSlop={8}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.primary }}>{t('common.done')}</Text>
            </TouchableOpacity>
          </View>
          {timePicker}
        </Modal>
      ) : showTimePicker ? (
        timePicker
      ) : null}

      <NotePickerModal
        visible={openPicker === 'note'}
        onClose={() => setOpenPicker(null)}
        onSelect={handleNoteSelected}
      />

      {openPicker && openPicker !== 'note' ? (
        <Modal
          visible
          onRequestClose={() => setOpenPicker(null)}
          bottomSheet
          contentStyle={{ padding: 16, paddingBottom: 36, maxHeight: '70%' }}
        >
          <View className="flex-row justify-between items-center mb-4">
            <Text style={{ fontSize: 18, fontWeight: '600', color: colors.text }}>{t(PICKER_TEXT[openPicker].title)}</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
              onPress={() => setOpenPicker(null)}
              hitSlop={8}
            >
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView>
            {pickerOptions.length === 0 ? (
              <Text style={{ textAlign: 'center', color: colors.textSecondary, paddingVertical: 24 }}>
                {t(PICKER_TEXT[openPicker].empty)}
              </Text>
            ) : (
              pickerOptions.map((option) => (
                <TouchableOpacity
                  key={option.key}
                  testID={`add-reminder.option.${option.key}`}
                  accessibilityRole="button"
                  onPress={() => {
                    setTarget(option.target);
                    setOpenPicker(null);
                  }}
                  style={{ paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: colors.border }}
                >
                  <Text style={{ color: colors.text, fontSize: 16 }}>{option.label}</Text>
                  {option.detail ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{option.detail}</Text>
                  ) : null}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </Modal>
      ) : null}
    </SafeAreaView>
  );
}
