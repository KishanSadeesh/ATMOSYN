"""
Lightweight in-memory TTL cache for AQI and weather responses.
Avoids redundant upstream API calls when multiple requests hit the same
coordinates within a short window (e.g. dashboard refresh, advisor generation).
"""
import time
from typing import Any, Dict, Optional, Tuple


class TTLCache:
    def __init__(self, ttl_seconds: int = 300, max_items: int = 256):
        self.ttl_seconds = ttl_seconds
        self.max_items = max_items
        self._store: Dict[str, Tuple[float, Any]] = {}

    def get(self, key: str) -> Optional[Any]:
        entry = self._store.get(key)
        if not entry:
            return None
        expires_at, value = entry
        if time.monotonic() > expires_at:
            self._store.pop(key, None)
            return None
        return value

    def set(self, key: str, value: Any) -> None:
        if len(self._store) >= self.max_items:
            now = time.monotonic()
            expired = [k for k, (exp, _) in self._store.items() if now > exp]
            for k in expired:
                self._store.pop(k, None)
            if len(self._store) >= self.max_items:
                # Evict oldest inserted key
                oldest_key = next(iter(self._store))
                self._store.pop(oldest_key, None)
        self._store[key] = (time.monotonic() + self.ttl_seconds, value)

    def clear(self) -> None:
        self._store.clear()
