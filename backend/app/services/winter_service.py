from datetime import date
from typing import Optional


def compute_winter_mode(
    temperature_c: Optional[float] = None,
    aqi: Optional[int] = None,
    latitude: Optional[float] = None,
    current_date: Optional[date] = None,
) -> bool:
    """
    Determine whether Winter Mode should be active:
    - Cold season (Nov-Feb in Northern Hemisphere, May-Aug in Southern Hemisphere)
    - Low temperature (<= 18.0 C)
    - High AQI (>= 201, Indian NAQI High band)
    """
    ref_date = current_date or date.today()
    month = ref_date.month

    if latitude is not None and latitude < 0:
        is_cold_season = month in {5, 6, 7, 8}
    else:
        is_cold_season = month in {11, 12, 1, 2}

    is_low_temp = temperature_c is not None and temperature_c <= 18.0
    is_high_aqi = aqi is not None and aqi >= 201

    return is_cold_season or is_low_temp or is_high_aqi
