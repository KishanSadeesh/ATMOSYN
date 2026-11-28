/**
 * Format a 24-hour "HH:MM" string into 12-hour "h:MM AM/PM" format.
 */
export function formatTime12h(time24: string): string {
  if (!time24 || !time24.includes(':')) return time24;
  const [hStr, mStr] = time24.split(':');
  const h = parseInt(hStr, 10);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const mins = (mStr || '00').slice(0, 2).padStart(2, '0');
  return `${hour12}:${mins} ${period}`;
}

export function parse12hParts(time24: string): {
  hour12: number;
  minute: string;
  period: 'AM' | 'PM';
} {
  const [hStr = '9', mStr = '00'] = (time24 || '09:00').split(':');
  const h = Math.min(23, Math.max(0, parseInt(hStr, 10) || 0));
  const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const minute = (mStr || '00').slice(0, 2).padStart(2, '0');
  return { hour12, minute, period };
}

export function to24hString(hour12: number, minute: string, period: 'AM' | 'PM'): string {
  let h = hour12 % 12;
  if (period === 'PM') h += 12;
  const mins = minute.padStart(2, '0');
  return `${String(h).padStart(2, '0')}:${mins}`;
}

/**
 * Step a 24-hour "HH:MM" time string by `deltaMinutes` (e.g. +15 or -15).
 */
export function stepTimeMinutes(time24: string, deltaMinutes: number): string {
  const [hStr = '9', mStr = '0'] = (time24 || '09:00').split(':');
  const totalMins = (parseInt(hStr, 10) || 0) * 60 + (parseInt(mStr, 10) || 0);
  const nextTotal = ((totalMins + deltaMinutes) % 1440 + 1440) % 1440;
  const nextH = Math.floor(nextTotal / 60);
  const nextM = nextTotal % 60;
  return `${String(nextH).padStart(2, '0')}:${String(nextM).padStart(2, '0')}`;
}
