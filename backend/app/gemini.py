"""Optional Gemini structured-JSON integration.

Every function returns None on any failure or missing credential. Callers then
fall back to deterministic local logic and expose that fact in the response.
No secret is ever logged or returned to the client.
"""

from __future__ import annotations

import base64
import json
import logging
from typing import Any

import httpx

from .config import get_settings
from .schemas import PlanAiExplanationOut

logger = logging.getLogger(__name__)

API_ROOT = "https://generativelanguage.googleapis.com/v1beta/models"

ANALYZE_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "category": {
            "type": "STRING",
            "enum": [
                "road_damage",
                "waste_management",
                "water_leakage",
                "streetlight_failure",
                "drainage",
                "other",
            ],
        },
        "severity": {
            "type": "STRING",
            "enum": ["critical", "high", "medium", "low"],
        },
        "confidence": {"type": "INTEGER"},
        "summary": {"type": "STRING"},
        "signals": {"type": "ARRAY", "items": {"type": "STRING"}},
        "suggested_crew": {
            "type": "STRING",
            "enum": ["Roadworks", "Sanitation", "Utilities", "Electrical", "General"],
        },
        "safety_risk": {"type": "INTEGER"},
    },
    "required": [
        "category",
        "severity",
        "confidence",
        "summary",
        "signals",
        "suggested_crew",
        "safety_risk",
    ],
}

EXPLAIN_SCHEMA: dict[str, Any] = {
    "type": "OBJECT",
    "properties": {
        "summary": {"type": "STRING"},
        "rationale": {"type": "ARRAY", "items": {"type": "STRING"}},
        "tradeoffs": {"type": "ARRAY", "items": {"type": "STRING"}},
        "caveats": {"type": "ARRAY", "items": {"type": "STRING"}},
    },
    "required": ["summary", "rationale", "tradeoffs", "caveats"],
}

ANALYZE_SYSTEM = (
    "You are CivicOS, a municipal infrastructure triage assistant. Classify the report "
    "using only the supplied text and image. Distinguish road damage, waste management, "
    "water leakage, streetlight failure, drainage and other infrastructure. Return a "
    "structured JSON assessment. Be conservative: if the evidence is ambiguous, say so "
    "in the summary and use a lower confidence. Do not claim a site inspection happened."
)

EXPLAIN_SYSTEM = (
    "You are an operations analyst explaining an OR-Tools CP-SAT dispatch plan. Use only "
    "the figures supplied in the user message. Do not invent costs, savings, incidents, "
    "causes, deadlines or live data. Mention concrete rupee amounts, crew-hours and order "
    "counts from the input. Explain why the solver traded off budget, trade capacity and "
    "weighted safety impact. Return JSON only."
)


async def _generate(parts: list[dict[str, Any]], schema: dict[str, Any], system: str) -> dict[str, Any] | None:
    settings = get_settings()
    if not settings.gemini_configured:
        return None

    url = f"{API_ROOT}/{settings.gemini_model}:generateContent"
    payload = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 1000,
            "responseMimeType": "application/json",
            "responseSchema": schema,
        },
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.post(
                url,
                headers={
                    "x-goog-api-key": settings.gemini_api_key,
                    "Content-Type": "application/json",
                },
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        if not isinstance(parsed, dict):
            return None
        return parsed
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError, json.JSONDecodeError) as error:
        logger.warning("Gemini request failed; using deterministic fallback (%s)", type(error).__name__)
        return None


def _bounded_int(value: object, minimum: int, maximum: int) -> int | None:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    return max(minimum, min(maximum, int(round(float(value)))))


async def analyze_with_gemini(
    *,
    description: str,
    category: str,
    address: str,
    area: str,
    image_bytes: bytes | None,
    image_mime: str | None,
) -> dict[str, object] | None:
    prompt = (
        "Assess this citizen infrastructure report.\n"
        f"Reported category: {category}\n"
        f"Area: {area or 'Unknown'}\n"
        f"Address / landmark: {address or 'Not supplied'}\n"
        f"Description: {description}\n\n"
        "Return the category, severity, confidence (0-100), a two-sentence summary, "
        "three or four evidence signals, the suggested crew type and a safety risk (0-100)."
    )
    parts: list[dict[str, Any]] = [{"text": prompt}]
    if image_bytes and image_mime in {"image/jpeg", "image/png", "image/webp", "image/gif"}:
        parts.append(
            {
                "inlineData": {
                    "mimeType": image_mime,
                    "data": base64.b64encode(image_bytes).decode("ascii"),
                }
            }
        )

    parsed = await _generate(parts, ANALYZE_SCHEMA, ANALYZE_SYSTEM)
    if not parsed:
        return None

    allowed_categories = {
        "road_damage",
        "waste_management",
        "water_leakage",
        "streetlight_failure",
        "drainage",
        "other",
    }
    allowed_severities = {"critical", "high", "medium", "low"}
    allowed_crews = {"Roadworks", "Sanitation", "Utilities", "Electrical", "General"}

    output_category = parsed.get("category")
    output_severity = parsed.get("severity")
    output_crew = parsed.get("suggested_crew")
    summary = parsed.get("summary")
    signals = parsed.get("signals")
    confidence = _bounded_int(parsed.get("confidence"), 0, 100)
    safety_risk = _bounded_int(parsed.get("safety_risk"), 0, 100)

    if (
        output_category not in allowed_categories
        or output_severity not in allowed_severities
        or output_crew not in allowed_crews
        or not isinstance(summary, str)
        or not summary.strip()
        or not isinstance(signals, list)
        or confidence is None
        or safety_risk is None
    ):
        return None

    clean_signals = [str(signal).strip() for signal in signals if str(signal).strip()][:5]
    if len(clean_signals) < 2:
        return None

    return {
        "category": output_category,
        "severity": output_severity,
        "confidence": confidence,
        "summary": summary.strip(),
        "signals": clean_signals,
        "suggested_crew": output_crew,
        "safety_risk": safety_risk,
        "source": "gemini",
        "model": get_settings().gemini_model,
        "notice": (
            "Gemini structured inference. A city operator must verify the assessment "
            "before dispatch; the model did not inspect the site."
        ),
    }


async def explain_plan(payload: dict[str, Any]) -> PlanAiExplanationOut | None:
    prompt = (
        "Explain this already-solved dispatch plan. Do not change it and do not invent numbers.\n\n"
        f"Budget limit (INR): {payload['budget']}\n"
        f"Budget used (INR): {payload['costUsed']}\n"
        f"Selected work orders: {payload['selectedCount']} of {payload['candidateCount']}\n"
        f"Crew-hours used: {payload['hoursUsed']} of {payload['totalHours']}\n"
        f"Critical orders selected: {payload['criticalSelected']} of {payload['criticalTotal']}\n"
        f"High-severity orders selected: {payload['highSelected']} of {payload['highTotal']}\n"
        f"Weighted impact score: {payload['impactScore']} (severity-first baseline: {payload['baselineImpactScore']})\n"
        f"People in selected impact radius: {payload['peopleProtected']}\n"
        f"Deferred by budget: {payload['deferredBudget']}\n"
        f"Deferred by crew-hours: {payload['deferredCrew']}\n"
        f"Deferred by lower priority: {payload['deferredPriority']}\n"
        f"Solver status: {payload['solverStatus']}\n"
        f"Selected titles: {', '.join(payload['selectedTitles'])}\n"
        f"Examples of deferred titles: {', '.join(payload['deferredTitles'])}\n\n"
        "Write a concise operations summary, three or four rationale bullets, two or three "
        "trade-off bullets and two caveats. Caveats must state that the estimates are demo "
        "inputs and that the CP-SAT solver optimises the supplied model, not real-world outcomes."
    )
    parsed = await _generate([{"text": prompt}], EXPLAIN_SCHEMA, EXPLAIN_SYSTEM)
    if not parsed:
        return None

    summary = parsed.get("summary")
    rationale = parsed.get("rationale")
    tradeoffs = parsed.get("tradeoffs")
    caveats = parsed.get("caveats")

    if not isinstance(summary, str) or not summary.strip():
        return None
    if not all(isinstance(value, list) and value for value in (rationale, tradeoffs, caveats)):
        return None

    def clean(values: list[Any], limit: int = 6) -> list[str]:
        return [str(value).strip() for value in values if str(value).strip()][:limit]

    return PlanAiExplanationOut(
        source="gemini",
        model=get_settings().gemini_model,
        summary=summary.strip(),
        rationale=clean(rationale),
        tradeoffs=clean(tradeoffs),
        caveats=clean(caveats),
    )
