import { getNextOccurrence, parseReminderTime, toNotificationWeekday, type DayOfWeek } from '@/models/Reminder';

// Wednesday, 10:00 local time.
const now = new Date(2024, 0, 10, 10, 0);

describe('getNextOccurrence', () => {
  it.each<[string, DayOfWeek[], string, Date]>([
    ['later today', ['wednesday'], '18:00', new Date(2024, 0, 10, 18, 0)],
    ['a week on when today has passed', ['wednesday'], '09:00', new Date(2024, 0, 17, 9, 0)],
    ['the closest day, not the first weekday', ['monday', 'thursday'], '09:00', new Date(2024, 0, 11, 9, 0)],
    ['across the week boundary', ['monday'], '09:00', new Date(2024, 0, 15, 9, 0)],
  ])('picks %s', (_label, days, time, expected) => {
    expect(getNextOccurrence(days, time, now)).toEqual(expected);
  });

  it('has none without days', () => {
    expect(getNextOccurrence([], '09:00', now)).toBeNull();
  });
});

it('reads the 24:05 some locales produced for five past midnight', () => {
  expect(parseReminderTime('24:05')).toEqual({ hour: 0, minute: 5 });
});

it('numbers weekdays from Sunday = 1', () => {
  expect((['sunday', 'monday', 'saturday'] as DayOfWeek[]).map(toNotificationWeekday)).toEqual([1, 2, 7]);
});
