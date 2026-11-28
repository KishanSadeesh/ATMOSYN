"""
Hourly AQI-Aware & Fixed/Flexible Scheduling Engine (Parts 6 & 7).
Preserves real fixed commitments (7h/8h/9h+, commute buffers, overnight, unknown end times)
and evaluates continuous candidate windows across ALL overlapping hourly AQI forecast intervals.
Never fabricates missing forecast data or claims absolute safety.
"""
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple


def parse_hhmm(time_str: str) -> int:
    parts = time_str.strip().split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid HH:MM time: {time_str}")
    h, m = int(parts[0]), int(parts[1])
    if not (0 <= h <= 23 and 0 <= m <= 59):
        raise ValueError(f"Time out of range: {time_str}")
    return h * 60 + m


def format_hhmm(minutes: int) -> str:
    norm = minutes % (24 * 60)
    return f"{norm // 60:02d}:{norm % 60:02d}"


def compute_interval_duration(start_time: str, end_time: str) -> int:
    """Compute duration in minutes between HH:MM start and end, supporting overnight."""
    s = parse_hhmm(start_time)
    e = parse_hhmm(end_time)
    if e <= s:
        e += 24 * 60
    return e - s


@dataclass
class FixedBlock:
    activity: str
    start_min: int
    end_min: Optional[int]  # None when end time is unknown
    commute_minutes: int = 0

    @property
    def blocked_start(self) -> int:
        return max(0, self.start_min - self.commute_minutes)

    @property
    def blocked_end(self) -> Optional[int]:
        if self.end_min is None:
            return None
        return self.end_min + self.commute_minutes


def intervals_overlap(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    return a_start < b_end and b_start < a_end


def overlaps_any_block(start_min: int, end_min: int, blocks: List[Tuple[int, int]]) -> bool:
    for b_start, b_end in blocks:
        if intervals_overlap(start_min, end_min, b_start, b_end):
            return True
    return False


def _extract_hourly_aqi_map(hourly_aqi: Optional[List[Dict[str, Any]]]) -> Dict[int, Dict[str, Any]]:
    """
    Map hour-start-minutes (0..1440+) -> forecast item.
    Only includes entries with a valid numeric `aqi`.
    """
    hour_map: Dict[int, Dict[str, Any]] = {}
    if not hourly_aqi:
        return hour_map
    for item in hourly_aqi:
        aqi_val = item.get("aqi")
        time_raw = item.get("time", "")
        if aqi_val is None or not isinstance(aqi_val, (int, float)):
            continue
        if "T" in time_raw:
            hhmm = time_raw.split("T")[1][:5]
        elif ":" in time_raw:
            hhmm = time_raw[:5]
        else:
            continue
        try:
            h_min = parse_hhmm(hhmm)
        except ValueError:
            continue
        hour_start = (h_min // 60) * 60
        hour_map[hour_start] = item
    return hour_map


@dataclass
class OutdoorSlotResult:
    status: str  # "optimal_outdoor_window" | "elevated_aqi_window" | "indoor_alternative" | "insufficient_forecast" | "no_available_window"
    start_time: Optional[str]
    end_time: Optional[str]
    duration_minutes: int
    max_aqi: Optional[int]
    avg_aqi: Optional[float]
    place_type: str  # "outdoor_best_hour" | "indoor"
    schedule_basis: str
    reason: str


def find_best_outdoor_slot(
    preferred_start: str,
    preferred_end: str,
    duration_minutes: int,
    hourly_aqi: Optional[List[Dict[str, Any]]],
    fixed_blocks: List[Tuple[int, int]],
    indoor_alternative_accepted: bool = False,
    step_minutes: int = 15,
) -> OutdoorSlotResult:
    """
    Evaluate all continuous candidate slots [s, s + duration_minutes] within [preferred_start, preferred_end]
    against ALL overlapping hourly AQI forecast intervals and fixed commitment blocks.
    """
    try:
        win_start = parse_hhmm(preferred_start)
        win_end = parse_hhmm(preferred_end)
    except ValueError:
        win_start, win_end = 6 * 60, 21 * 60

    if win_end <= win_start:
        win_end += 24 * 60

    hour_map = _extract_hourly_aqi_map(hourly_aqi)
    if not hour_map:
        return OutdoorSlotResult(
            status="insufficient_forecast",
            start_time=None,
            end_time=None,
            duration_minutes=duration_minutes,
            max_aqi=None,
            avg_aqi=None,
            place_type="indoor" if indoor_alternative_accepted else "outdoor_best_hour",
            schedule_basis="insufficient_forecast",
            reason="Hourly air forecast unavailable today.",
        )

    candidates: List[Tuple[int, float, int, int]] = []  # (max_aqi, weighted_avg, slot_start, slot_end)
    had_non_conflicting_slot = False

    s = win_start
    while s + duration_minutes <= win_end:
        e = s + duration_minutes
        if not overlaps_any_block(s, e, fixed_blocks):
            had_non_conflicting_slot = True
            # Evaluate every overlapping hourly interval [h, h+60)
            first_hour = (s // 60) * 60
            last_hour = ((e - 1) // 60) * 60
            covered = True
            weighted_sum = 0.0
            max_aqi = -1

            h = first_hour
            while h <= last_hour:
                norm_h = h % (24 * 60)
                item = hour_map.get(norm_h)
                if item is None:
                    covered = False
                    break
                overlap_mins = min(e, h + 60) - max(s, h)
                aqi_val = int(item["aqi"])
                weighted_sum += aqi_val * overlap_mins
                if aqi_val > max_aqi:
                    max_aqi = aqi_val
                h += 60

            if covered and max_aqi >= 0:
                avg_aqi = round(weighted_sum / duration_minutes, 1)
                candidates.append((max_aqi, avg_aqi, s, e))
        s += step_minutes

    if not had_non_conflicting_slot:
        return OutdoorSlotResult(
            status="no_available_window",
            start_time=None,
            end_time=None,
            duration_minutes=duration_minutes,
            max_aqi=None,
            avg_aqi=None,
            place_type="indoor" if indoor_alternative_accepted else "outdoor_best_hour",
            schedule_basis="conflict_blocked",
            reason="No conflict-free outdoor window available.",
        )

    if not candidates:
        return OutdoorSlotResult(
            status="insufficient_forecast",
            start_time=None,
            end_time=None,
            duration_minutes=duration_minutes,
            max_aqi=None,
            avg_aqi=None,
            place_type="indoor" if indoor_alternative_accepted else "outdoor_best_hour",
            schedule_basis="insufficient_forecast",
            reason="Hourly forecast coverage is insufficient for this duration.",
        )

    # Rank by lowest max_aqi across the full interval, then lowest weighted average
    candidates.sort(key=lambda c: (c[0], c[1], c[2]))
    best_max, best_avg, best_s, best_e = candidates[0]
    start_str = format_hhmm(best_s)
    end_str = format_hhmm(best_e)

    if best_max <= 100:
        return OutdoorSlotResult(
            status="optimal_outdoor_window",
            start_time=start_str,
            end_time=end_str,
            duration_minutes=duration_minutes,
            max_aqi=best_max,
            avg_aqi=best_avg,
            place_type="outdoor_best_hour",
            schedule_basis="forecast_optimized",
            reason=f"Lowest forecast AQI window available ({start_str}–{end_str}).",
        )

    if indoor_alternative_accepted:
        return OutdoorSlotResult(
            status="indoor_alternative",
            start_time=start_str,
            end_time=end_str,
            duration_minutes=duration_minutes,
            max_aqi=best_max,
            avg_aqi=best_avg,
            place_type="indoor",
            schedule_basis="indoor_alternative",
            reason=f"Forecast AQI is elevated ({best_max}); indoor alternative chosen.",
        )

    return OutdoorSlotResult(
        status="elevated_aqi_window",
        start_time=start_str,
        end_time=end_str,
        duration_minutes=duration_minutes,
        max_aqi=best_max,
        avg_aqi=best_avg,
        place_type="outdoor_best_hour",
        schedule_basis="forecast_optimized",
        reason=f"Lowest forecast AQI window available ({best_max} forecast AQI).",
    )


def find_flexible_slot(
    preferred_start: str,
    preferred_end: str,
    duration_minutes: int,
    fixed_blocks: List[Tuple[int, int]],
    step_minutes: int = 15,
) -> Optional[Tuple[str, str]]:
    """Find earliest non-overlapping slot within preferred window avoiding fixed blocks."""
    try:
        win_start = parse_hhmm(preferred_start)
        win_end = parse_hhmm(preferred_end)
    except ValueError:
        win_start, win_end = 7 * 60, 21 * 60
    if win_end <= win_start:
        win_end += 24 * 60

    s = win_start
    while s + duration_minutes <= win_end:
        e = s + duration_minutes
        if not overlaps_any_block(s, e, fixed_blocks):
            return format_hhmm(s), format_hhmm(e)
        s += step_minutes
    return None
