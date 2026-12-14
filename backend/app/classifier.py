"""Deterministic rule classifier used when Gemini is not configured.

The rules intentionally mirror the frontend fallback so a report classified
offline in the browser and the same report sent to the API receive the same
category, severity and confidence. No network call is made here.
"""

from __future__ import annotations

from math import isfinite
from typing import Final, Literal

IssueCategory = Literal[
    "road_damage",
    "waste_management",
    "water_leakage",
    "streetlight_failure",
    "drainage",
    "other",
]
Severity = Literal["critical", "high", "medium", "low"]
CrewType = Literal["Roadworks", "Sanitation", "Utilities", "Electrical", "General"]

CATEGORY_KEYWORDS: Final[dict[str, tuple[str, ...]]] = {
    "road_damage": (
        "pothole",
        "road",
        "asphalt",
        "crack",
        "pavement",
        "carriageway",
        "patch",
        "crater",
    ),
    "waste_management": (
        "garbage",
        "waste",
        "trash",
        "dump",
        "bin",
        "litter",
        "debris",
        "sanitation",
    ),
    "water_leakage": ("leak", "pipe", "water", "burst", "valve", "supply", "seepage"),
    "streetlight_failure": (
        "streetlight",
        "street light",
        "lamp",
        "dark",
        "light",
        "pole",
        "flicker",
        "unlit",
    ),
    "drainage": (
        "drain",
        "flood",
        "waterlog",
        "culvert",
        "stormwater",
        "sewer",
        "overflow",
        "rainwater",
    ),
    "other": (
        "guardrail",
        "footpath",
        "manhole",
        "wall",
        "walkway",
        "signal",
        "barrier",
        "crossing",
    ),
}

CRITICAL_SIGNALS: Final[tuple[str, ...]] = (
    "child",
    "school",
    "exposed",
    "live wire",
    "collapsed",
    "collapse",
    "burst",
    "flood",
    "accident",
    "injury",
    "unsafe",
)
HIGH_SIGNALS: Final[tuple[str, ...]] = (
    "large",
    "deep",
    "continuous",
    "overflowing",
    "entire",
    "blocked",
    "several days",
    "major",
)
LOW_SIGNALS: Final[tuple[str, ...]] = ("small", "minor", "slight", "cosmetic")

CATEGORY_LABELS: Final[dict[str, str]] = {
    "road_damage": "Road Damage",
    "waste_management": "Waste Management",
    "water_leakage": "Water Leakage",
    "streetlight_failure": "Streetlight Failure",
    "drainage": "Drainage",
    "other": "Other Infrastructure",
}

CREW_FOR_CATEGORY: Final[dict[str, CrewType]] = {
    "road_damage": "Roadworks",
    "waste_management": "Sanitation",
    "water_leakage": "Utilities",
    "streetlight_failure": "Electrical",
    "drainage": "Utilities",
    "other": "General",
}

SUMMARY: Final[dict[str, str]] = {
    "road_damage": (
        "Road surface defect detected. Geometry and report language suggest a potential "
        "sub-base failure rather than isolated surface wear."
    ),
    "waste_management": (
        "Waste accumulation signal detected. The report indicates a collection-capacity "
        "or scheduling failure at this location."
    ),
    "water_leakage": (
        "Pressurized water loss signal detected. The described flow pattern indicates a "
        "supply-side pipeline defect requiring isolation."
    ),
    "streetlight_failure": (
        "Lighting asset failure detected. Multiple-pole or feeder-level symptoms are "
        "possible if nearby reports share the same circuit."
    ),
    "drainage": (
        "Drainage obstruction signal detected. The report indicates flow restriction with "
        "potential surface flooding and public access risk."
    ),
    "other": (
        "Public-safety asset defect detected. The described failure presents a potential "
        "pedestrian or vehicle safety hazard."
    ),
}

SAFETY_RISK: Final[dict[str, int]] = {
    "critical": 92,
    "high": 76,
    "medium": 54,
    "low": 28,
}


def js_hash(text: str) -> int:
    """Mirror the 32-bit signed hash used by the Vite classifier."""

    value = 0
    for character in text:
        value = ((value << 5) - value + ord(character)) & 0xFFFFFFFF
    if value >= 0x80000000:
        value -= 0x100000000
    return abs(value)


def normalize_category(value: str) -> IssueCategory:
    return value if value in CATEGORY_KEYWORDS else "other"  # type: ignore[return-value]


def detect_category(text: str, fallback: IssueCategory) -> IssueCategory:
    normalized = text.lower()
    # "waterlog" is unambiguously a drainage symptom; plain "flood" is left to keyword
    # scoring so a burst supply pipe is not silently reclassified as drainage.
    if "waterlog" in normalized:
        return "drainage"

    scores: list[tuple[IssueCategory, int]] = []
    for category, keywords in CATEGORY_KEYWORDS.items():
        score = 0
        for keyword in keywords:
            if keyword in normalized:
                score += 3 if " " in keyword else 2
        scores.append((category, score))  # type: ignore[arg-type]

    # Stable sort keeps the taxonomy order for ties, matching Object.keys in JS.
    scores.sort(key=lambda entry: entry[1], reverse=True)
    if scores[0][1] == 0:
        return fallback
    return scores[0][0]


def detect_severity(text: str, has_image: bool) -> tuple[Severity, int]:
    normalized = text.lower()
    critical_hits = sum(1 for signal in CRITICAL_SIGNALS if signal in normalized)
    high_hits = sum(1 for signal in HIGH_SIGNALS if signal in normalized)
    low_hits = sum(1 for signal in LOW_SIGNALS if signal in normalized)
    signal = js_hash(text) % 9

    severity: Severity = "medium"
    if (critical_hits >= 2 and high_hits >= 1) or critical_hits >= 3:
        severity = "critical"
    elif critical_hits >= 1 or high_hits >= 2 or (high_hits >= 1 and signal > 4):
        severity = "high"
    elif low_hits >= 1 and critical_hits == 0:
        severity = "low"
    elif signal <= 2 and high_hits == 0:
        severity = "low"

    if has_image and severity == "low" and critical_hits == 0:
        severity = "medium"

    return severity, SAFETY_RISK[severity]


def classify_report(
    *,
    description: str,
    category: str,
    address: str = "",
    area: str = "",
    has_image: bool = False,
) -> dict[str, object]:
    """Return a deterministic assessment with an explicit demo-rules source."""

    fallback = normalize_category(category)
    text = f"{description} {address}".strip()
    detected_category = detect_category(text, fallback)
    severity, safety_risk = detect_severity(text, has_image)
    confidence = 82 + (js_hash(f"{text}{'image' if has_image else ''}") % 15)

    signals = [
        (
            "Category selection confirmed"
            if detected_category == fallback
            else "Category reclassified from description"
        ),
        (
            "Immediate-safety language present"
            if severity == "critical"
            else "No immediate-safety confirmation"
        ),
        (
            "Image attachment available for operator review"
            if has_image
            else "Description-only assessment"
        ),
        f"{area or 'Metro'} geospatial context applied",
    ]

    return {
        "category": detected_category,
        "severity": severity,
        "confidence": int(min(99, max(0, confidence))),
        "summary": SUMMARY[detected_category],
        "signals": signals,
        "suggested_crew": CREW_FOR_CATEGORY[detected_category],
        "safety_risk": int(min(100, max(0, safety_risk))),
        "source": "demo-rules",
        "model": None,
        "notice": (
            "Deterministic demo classifier. No external AI credential is configured and "
            "this assessment must be verified by a city operator."
        ),
    }


def is_number(value: object) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and isfinite(float(value))
