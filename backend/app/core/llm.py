"""
Shared NVIDIA NIM API client for structured JSON and text generation.
Uses httpx.AsyncClient against the OpenAI-compatible NVIDIA Integrate endpoint.
NVIDIA is the ONLY AI provider for Urban Air Guardian.
"""
import json
import logging
import re
from typing import Any, Dict, Optional, Type, TypeVar
import httpx
from pydantic import BaseModel, ValidationError
from app.core.config import settings

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


def get_nvidia_api_key() -> str:
    """Return configured NVIDIA API key from backend environment variables."""
    if settings.NVIDIA_API_KEY:
        return settings.NVIDIA_API_KEY.strip()
    return ""


def get_nvidia_chat_url() -> str:
    """Return the NVIDIA chat completions endpoint URL."""
    base = (settings.NVIDIA_BASE_URL or "https://integrate.api.nvidia.com/v1").strip().rstrip("/")
    return f"{base}/chat/completions"


def _strip_json_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _build_timeout(timeout_seconds: float) -> httpx.Timeout:
    return httpx.Timeout(
        connect=min(5.0, timeout_seconds),
        read=timeout_seconds,
        write=10.0,
        pool=5.0,
    )


async def call_nvidia_chat(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
    timeout_seconds: float = 25.0,
    max_tokens: int = 1500,
    json_mode: bool = True,
) -> Optional[str]:
    """
    Call NVIDIA NIM chat completions using the configured model.
    Handles timeouts, rate limits, and provider errors safely without logging API keys.
    """
    api_key = get_nvidia_api_key()
    if not api_key:
        logger.debug("[NVIDIA] NVIDIA_API_KEY not configured")
        return None

    model_id = (settings.NVIDIA_MODEL or "").strip()
    if not model_id:
        logger.error("[NVIDIA] NVIDIA_MODEL is not configured")
        return None

    url = get_nvidia_chat_url()
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    payload: Dict[str, Any] = {
        "model": model_id,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    try:
        async with httpx.AsyncClient(timeout=_build_timeout(timeout_seconds)) as client:
            resp = await client.post(url, headers=headers, json=payload)

        if resp.status_code == 429:
            logger.warning("[NVIDIA] Rate limit hit (429) for model '%s'", model_id)
            return None
        if resp.status_code >= 500:
            logger.warning("[NVIDIA] Provider server error (%s) for model '%s'", resp.status_code, model_id)
            return None
        if resp.status_code >= 400:
            logger.warning("[NVIDIA] Request error (%s) for model '%s'", resp.status_code, model_id)
            return None

        data = resp.json()
        choices = data.get("choices")
        if not isinstance(choices, list) or not choices:
            logger.warning("[NVIDIA] Empty choices in response from model '%s'", model_id)
            return None

        content = choices[0].get("message", {}).get("content", "")
        if not isinstance(content, str) or not content.strip():
            logger.warning("[NVIDIA] Empty message content from model '%s'", model_id)
            return None

        return content.strip()

    except httpx.TimeoutException:
        logger.warning("[NVIDIA] Request timed out after %.1fs for model '%s'", timeout_seconds, model_id)
        return None
    except httpx.RequestError as exc:
        logger.warning("[NVIDIA] Network error contacting NVIDIA API: %s", type(exc).__name__)
        return None
    except ValueError as exc:
        logger.warning("[NVIDIA] Invalid JSON envelope from NVIDIA API: %s", exc)
        return None


async def call_nvidia_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
    timeout_seconds: float = 25.0,
    max_tokens: int = 1500,
    response_model: Optional[Type[T]] = None,
) -> Optional[Any]:
    """
    Call NVIDIA NIM chat completions and return parsed JSON dict (or validated Pydantic model).
    Returns None on provider failure, invalid JSON, or Pydantic validation error.
    """
    content = await call_nvidia_chat(
        system_prompt=system_prompt,
        user_prompt=user_prompt,
        temperature=temperature,
        timeout_seconds=timeout_seconds,
        max_tokens=max_tokens,
        json_mode=True,
    )
    if not content:
        return None

    try:
        parsed = json.loads(_strip_json_fences(content))
    except json.JSONDecodeError as exc:
        logger.warning("[NVIDIA] Failed to parse JSON content: %s", exc)
        return None

    if response_model is not None:
        try:
            return response_model.model_validate(parsed)
        except ValidationError as exc:
            logger.warning("[NVIDIA] Pydantic validation failed for %s: %s", response_model.__name__, exc)
            return None

    return parsed
