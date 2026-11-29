import { formatTime12h } from './timeFormat';
import type { HourlyAQIItem } from '../types/aqi';

export interface GoalAqiSuggestion {
  status: 'suggest_change' | 'good' | 'unavailable';
  statement: string;
  suggestedTime24?: string;
}

/**
 * Compare a goal's scheduled start time against the 24-hour AQI forecast
 * and return a concise one-line suggestion.
 */
export function analyzeGoalAgainstHourlyAqi(
  startTime24: string,
  placeType: string | undefined,
  hourlyAqi: HourlyAQIItem[]
): GoalAqiSuggestion {
  if (!hourlyAqi || hourlyAqi.length === 0) {
    return { status: 'unavailable', statement: '' };
  }

  const parsed = hourlyAqi
    .map((item) => {
      const d = new Date(item.time);
      if (Number.isNaN(d.getTime())) return null;
      return {
        item,
        hour: d.getHours(),
        time24: `${String(d.getHours()).padStart(2, '0')}:00`,
      };
    })
    .filter((x): x is { item: HourlyAQIItem; hour: number; time24: string } => x !== null);

  if (parsed.length === 0) {
    return { status: 'unavailable', statement: '' };
  }

  const [hStr = '9'] = (startTime24 || '09:00').split(':');
  const goalHour = Math.min(23, Math.max(0, parseInt(hStr, 10) || 0));

  let scheduled = parsed.find((p) => p.hour === goalHour);
  if (!scheduled) {
    scheduled = parsed.reduce((best, curr) => {
      const currDiff = Math.abs(curr.hour - goalHour);
      const bestDiff = Math.abs(best.hour - goalHour);
      return currDiff < bestDiff ? curr : best;
    }, parsed[0]);
  }

  // Prefer daytime/waking hours (6 AM - 9 PM) for suggestions, falling back to all hours
  const wakingHours = parsed.filter((p) => p.hour >= 6 && p.hour <= 21);
  const candidates = wakingHours.length > 0 ? wakingHours : parsed;
  const bestWindow = candidates.reduce(
    (best, curr) => (curr.item.aqi < best.item.aqi ? curr : best),
    candidates[0]
  );

  const scheduledAqi = Math.round(scheduled.item.aqi);
  const bestAqi = Math.round(bestWindow.item.aqi);
  const diff = scheduledAqi - bestAqi;
  const isOutdoor = placeType === 'outdoor_best_hour';

  const shouldSuggest =
    bestWindow.hour !== scheduled.hour &&
    ((isOutdoor && (diff >= 10 || scheduledAqi > 100)) ||
      diff >= 20 ||
      (scheduledAqi > 100 && bestAqi < scheduledAqi));

  if (shouldSuggest) {
    return {
      status: 'suggest_change',
      suggestedTime24: bestWindow.time24,
      statement: `At ${formatTime12h(startTime24)}, AQI is ~${scheduledAqi} (${scheduled.item.band}) — ${formatTime12h(bestWindow.time24)} has cleaner air (AQI ~${bestAqi}, ${bestWindow.item.band}).`,
    };
  }

  return {
    status: 'good',
    statement: `${formatTime12h(startTime24)} looks good on the AQI meter (AQI ~${scheduledAqi}, ${scheduled.item.band}).`,
  };
}
