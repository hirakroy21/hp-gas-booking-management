import type { BookingCycleStatus, LanguageMode } from '../types';

export const BOOKING_CYCLE_DAYS = 25;
export const SHOP_TIMEZONE = 'Asia/Kolkata';

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Returns the current calendar date (YYYY-MM-DD) strictly in Asia/Kolkata timezone.
 */
export function getKolkataToday(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(now);
}

/**
 * Returns yesterday's calendar date (YYYY-MM-DD) in Asia/Kolkata timezone.
 */
export function getKolkataYesterday(todayKolkata: string): string {
  return addCalendarDays(todayKolkata, -1);
}

/**
 * Returns YYYY-MM prefix for the current month in Asia/Kolkata.
 */
export function getMonthPrefix(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Pure calendar-day addition with zero UTC/local timezone drift.
 * Example: addCalendarDays('2026-12-13', 25) === '2027-01-07'.
 */
export function addCalendarDays(dateStr: string, days: number): string {
  if (!ISO_DATE_REGEX.test(dateStr)) {
    return '';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day + days));
  const y = utcDate.getUTCFullYear();
  const m = String(utcDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(utcDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates Next Booking Date = Last Booking Date + 25 Calendar Days.
 */
export function calculateNextBookingDate(lastBookingDate: string): string {
  if (!lastBookingDate || !ISO_DATE_REGEX.test(lastBookingDate)) {
    return '';
  }
  return addCalendarDays(lastBookingDate, BOOKING_CYCLE_DAYS);
}

/**
 * Automatically evaluates the 25-day booking status for a customer against Asia/Kolkata today.
 * - If never booked or today >= nextBookingDate => READY_TO_BOOK (Green)
 * - If today < nextBookingDate => ALREADY_BOOKED (Yellow)
 */
export function getBookingCycleStatus(
  lastBookingDate: string,
  nextBookingDate: string,
  todayKolkata: string
): BookingCycleStatus {
  if (!lastBookingDate || !ISO_DATE_REGEX.test(lastBookingDate)) {
    return 'READY_TO_BOOK';
  }
  const effectiveNextDate =
    nextBookingDate && ISO_DATE_REGEX.test(nextBookingDate)
      ? nextBookingDate
      : calculateNextBookingDate(lastBookingDate);

  if (!effectiveNextDate) {
    return 'READY_TO_BOOK';
  }
  return todayKolkata >= effectiveNextDate ? 'READY_TO_BOOK' : 'ALREADY_BOOKED';
}

/**
 * Returns signed calendar day difference: targetDate - fromDate.
 * Positive means targetDate is in the future (days remaining).
 * Zero means today. Negative means overdue/passed by N days.
 */
export function diffCalendarDays(fromDate: string, targetDate: string): number | null {
  if (!ISO_DATE_REGEX.test(fromDate) || !ISO_DATE_REGEX.test(targetDate)) {
    return null;
  }
  const [fy, fm, fd] = fromDate.split('-').map(Number);
  const [ty, tm, td] = targetDate.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const targetUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((targetUtc - fromUtc) / 86_400_000);
}

/**
 * Formats YYYY-MM-DD into a human-friendly readable date (e.g. 13 Dec 2026).
 */
export function formatDisplayDate(dateStr: string, lang: LanguageMode = 'en'): string {
  if (!dateStr || !ISO_DATE_REGEX.test(dateStr)) {
    return lang === 'bn' ? 'এখনো বুক হয়নি' : lang === 'both' ? 'Not booked / বুক হয়নি' : 'Not booked';
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const dateObj = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const locale = lang === 'bn' ? 'bn-IN' : 'en-IN';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dateObj);
}

/**
 * Normalizes a consumer number into an uppercase Firestore-safe document ID key
 * matching ^[A-Z0-9_\-]+$ for atomic uniqueness enforcement.
 */
export function normalizeConsumerKey(consumerNumber: string): string {
  return consumerNumber
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40);
}

/**
 * Converts a User ID or Mobile Number into a Firebase Authentication email identifier.
 * If the user enters a full email containing "@", uses it directly.
 * Otherwise maps sanitized User ID / Mobile Number to `<id>@hpgas.shop`.
 */
export const SHOP_AUTH_DOMAIN = 'hpgas.shop';

export function loginIdToAuthEmail(rawInput: string): string {
  const trimmed = rawInput.trim().toLowerCase();
  if (!trimmed) return '';
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const cleaned = trimmed.replace(/\s+/g, '');
  return `${cleaned}@${SHOP_AUTH_DOMAIN}`;
}

export function authEmailToDisplayLoginId(email: string | null | undefined): string {
  if (!email) return '';
  const suffix = `@${SHOP_AUTH_DOMAIN}`;
  if (email.toLowerCase().endsWith(suffix)) {
    return email.slice(0, -suffix.length);
  }
  return email;
}
