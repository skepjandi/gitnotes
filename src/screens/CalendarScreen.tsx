import React, { useMemo, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
} from 'date-fns';

import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../contexts/ThemeContext';
import { useNotes } from '../contexts/NoteContext';
import { SafeAreaView } from '../components/ui/SafeAreaView';
import { ScreenHeader, useScreenHeaderHeight } from '../components/ui/ScreenHeader';
import {
  getJournalEntries,
  findJournalEntry,
  buildJournalEditorParams,
  parseJournalDateFromTitle,
} from '../services/JournalService';
import { HapticService } from '../utils/haptics';
import { stripPreview } from '../utils/notePreview';
import { useTranslation } from 'react-i18next';

type CalendarRouteProp = RouteProp<RootStackParamList, 'Calendar'>;
type CalendarNavProp = NativeStackNavigationProp<RootStackParamList>;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function CalendarScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<CalendarNavProp>();
  const route = useRoute<CalendarRouteProp>();
  const { colors } = useTheme();
  const { notes } = useNotes();
  const headerHeight = useScreenHeaderHeight();

  const initialDate = route.params?.selectedDate
    ? new Date(route.params.selectedDate)
    : new Date();

  const [currentMonth, setCurrentMonth] = React.useState(() =>
    startOfMonth(initialDate),
  );

  const journalEntries = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return getJournalEntries(notes, start, end);
  }, [notes, currentMonth]);

  const calendarWeeks = useMemo(() => {
    const days = eachDayOfInterval({
      start: startOfWeek(startOfMonth(currentMonth)),
      end: endOfWeek(endOfMonth(currentMonth)),
    });
    return Array.from({ length: days.length / 7 }, (_, week) => days.slice(week * 7, week * 7 + 7));
  }, [currentMonth]);

  const hasEntryOnDate = useCallback(
    (date: Date) => {
      return !!findJournalEntry(notes, date);
    },
    [notes],
  );

  const handlePrevMonth = useCallback(() => {
    HapticService.light();
    setCurrentMonth((prev) => subMonths(prev, 1));
  }, []);

  const handleNextMonth = useCallback(() => {
    HapticService.light();
    setCurrentMonth((prev) => addMonths(prev, 1));
  }, []);

  const handleDayPress = useCallback(
    (date: Date) => {
      HapticService.medium();
      const existing = findJournalEntry(notes, date);
      if (existing) {
        navigation.navigate('NoteEditor', { noteId: existing.id });
        return;
      }
      navigation.navigate('NoteEditor', buildJournalEditorParams(date));
    },
    [navigation, notes],
  );

  const renderDay = useCallback(
    (item: Date) => {
      const inMonth = isSameMonth(item, currentMonth);
      const today = isToday(item);
      const entryExists = hasEntryOnDate(item);

      return (
        <TouchableOpacity
          key={item.getTime()}
          accessibilityRole="button"
          accessibilityLabel={`${format(item, 'EEEE, MMMM d')}${entryExists ? ', journal entry' : ''}`}
          onPress={() => handleDayPress(item)}
          style={{
            flex: 1,
            aspectRatio: 1,
            alignItems: 'center',
            justifyContent: 'center',
            margin: 2,
            borderRadius: 8,
            backgroundColor: today
              ? colors.primary
              : inMonth
                ? colors.surface
                : colors.background,
          }}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: today ? '700' : '500',
              color: today
                ? '#FFFFFF'
                : inMonth
                  ? colors.text
                  : colors.textSecondary,
            }}
          >
            {format(item, 'd')}
          </Text>
          {entryExists && (
            <View
              style={{
                width: 4,
                height: 4,
                borderRadius: 2,
                backgroundColor: today ? '#FFFFFF' : colors.primary,
                marginTop: 2,
              }}
            />
          )}
        </TouchableOpacity>
      );
    },
    [currentMonth, colors, hasEntryOnDate, handleDayPress],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <ScreenHeader
        title="Calendar"
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 96, paddingTop: headerHeight }}>
        {/* Month Navigation Header */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}
        >
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.previousMonth')} onPress={handlePrevMonth} style={{ padding: 8 }}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text
            style={{ fontSize: 18, fontWeight: '600', color: colors.text }}
          >
            {format(currentMonth, 'MMMM yyyy')}
          </Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={t('a11y.nextMonth')} onPress={handleNextMonth} style={{ padding: 8 }}>
            <Ionicons name="chevron-forward" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        {/* Weekday Headers */}
        <View
          style={{
            flexDirection: 'row',
            marginBottom: 8,
          }}
        >
          {WEEKDAYS.map((day) => (
            <View key={day} style={{ flex: 1, alignItems: 'center' }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: colors.textSecondary,
                }}
              >
                {day}
              </Text>
            </View>
          ))}
        </View>

        {/* Calendar Grid */}
        {calendarWeeks.map((week) => (
          <View key={week[0].getTime()} testID="calendar.week" style={{ flexDirection: 'row' }}>
            {week.map(renderDay)}
          </View>
        ))}

        <View style={{ marginTop: 16 }}>
          <Text
            style={{
              fontSize: 14,
              fontWeight: '600',
              color: colors.textSecondary,
              marginBottom: 8,
            }}
          >
            {journalEntries.length === 0
              ? 'No entries this month'
              : `${journalEntries.length} ${journalEntries.length === 1 ? 'entry' : 'entries'} this month`}
          </Text>
          {journalEntries.map((item) => {
              const entryDate = parseJournalDateFromTitle(item.title);
              const dayLabel = entryDate ? format(entryDate, 'EEE, MMM d') : '';
              const preview = stripPreview(item.content, item.format).slice(0, 60);
              return (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('NoteEditor', { noteId: item.id })}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 12,
                    paddingHorizontal: 4,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '500', color: colors.text }}>
                      {dayLabel}
                    </Text>
                    {preview ? (
                      <Text
                        style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}
                        numberOfLines={1}
                      >
                        {preview}
                      </Text>
                    ) : null}
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                </TouchableOpacity>
              );
            })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
