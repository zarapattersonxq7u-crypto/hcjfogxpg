export const BAGHDAD_TZ = 'Asia/Baghdad';

const dateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: BAGHDAD_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: BAGHDAD_TZ,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const weekdayFormatter = new Intl.DateTimeFormat('ar-IQ', {
  timeZone: BAGHDAD_TZ,
  weekday: 'short',
});

const longDateFormatter = new Intl.DateTimeFormat('ar-IQ', {
  timeZone: BAGHDAD_TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const dayMonthFormatter = new Intl.DateTimeFormat('ar-IQ', {
  timeZone: BAGHDAD_TZ,
  day: 'numeric',
  month: 'short',
});

function isValidDate(value: Date) {
  return !Number.isNaN(value.getTime());
}

/** Today's calendar date in Baghdad (YYYY-MM-DD). */
export function baghdadToday(): string {
  return dateKeyFormatter.format(new Date());
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return isValidDate(date) && date.toISOString().slice(0, 10) === value;
}

export function addDays(dateKey: string, days: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** Noon UTC of a calendar date key: safely inside the same Baghdad day. */
function calendarDate(key: string): Date {
  return new Date(`${key}T12:00:00Z`);
}

/** HH:MM in Baghdad for a UTC instant. Never adds hours manually. */
export function formatBaghdadTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (!isValidDate(date)) return '—';
  return timeFormatter.format(date);
}

export function formatBaghdadDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (!isValidDate(date)) return '—';
  return `${dayMonthFormatter.format(date)} — ${timeFormatter.format(date)}`;
}

export function formatDateLong(dateKey: string): string {
  const date = calendarDate(dateKey);
  return isValidDate(date) ? longDateFormatter.format(date) : dateKey;
}

export function formatWeekday(dateKey: string): string {
  const date = calendarDate(dateKey);
  return isValidDate(date) ? weekdayFormatter.format(date) : '';
}

export function formatDayMonth(dateKey: string): string {
  const date = calendarDate(dateKey);
  return isValidDate(date) ? dayMonthFormatter.format(date) : dateKey;
}

export function relativeDayLabel(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'اليوم';
  if (dateKey === addDays(todayKey, -1)) return 'أمس';
  if (dateKey === addDays(todayKey, 1)) return 'غداً';
  if (dateKey === addDays(todayKey, 2)) return 'بعد غد';
  return formatWeekday(dateKey);
}

/** "اليوم 21:00" / "غداً 12:30" for a fixture kickoff in Baghdad time. */
export function kickoffLabel(
  kickoffUtc: string | null,
  kickoffBaghdad: { date: string; time: string } | null,
  todayKey: string,
): string {
  if (kickoffBaghdad) {
    const day = relativeDayLabel(kickoffBaghdad.date, todayKey);
    return `${day} ${kickoffBaghdad.time}`;
  }
  if (!kickoffUtc) return 'التوقيت غير متوفر من المصدر';
  const date = new Date(kickoffUtc);
  if (!isValidDate(date)) return 'التوقيت غير متوفر من المصدر';
  const day = relativeDayLabel(dateKeyFormatter.format(date), todayKey);
  return `${day} ${timeFormatter.format(date)}`;
}

export function fixtureDateKey(fixture: {
  kickoffUtc: string | null;
  kickoffBaghdad: { date: string; time: string } | null;
  venueLocalDate: string | null;
}): string | null {
  if (fixture.kickoffBaghdad?.date) return fixture.kickoffBaghdad.date;
  if (fixture.kickoffUtc) return dateKeyFormatter.format(new Date(fixture.kickoffUtc));
  return fixture.venueLocalDate || null;
}
