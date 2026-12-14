import { CATEGORY_META } from '@/data/constants'
import type {
  AiClassification,
  CrewType,
  IssueCategory,
  ReportDraft,
  Severity,
} from '@/data/types'
import { getApiUrl } from './api'
import { sleep } from './utils'

const CATEGORY_KEYWORDS: Record<IssueCategory, string[]> = {
  road_damage: ['pothole', 'road', 'asphalt', 'crack', 'pavement', 'carriageway', 'patch', 'crater'],
  waste_management: ['garbage', 'waste', 'trash', 'dump', 'bin', 'litter', 'debris', 'sanitation'],
  water_leakage: ['leak', 'pipe', 'water', 'burst', 'valve', 'supply', 'seepage'],
  streetlight_failure: ['streetlight', 'street light', 'lamp', 'dark', 'light', 'pole', 'flicker', 'unlit'],
  drainage: ['drain', 'flood', 'waterlog', 'culvert', 'stormwater', 'sewer', 'overflow', 'rainwater'],
  other: ['guardrail', 'footpath', 'manhole', 'wall', 'walkway', 'signal', 'barrier', 'crossing'],
}

const CRITICAL_SIGNALS = [
  'child',
  'school',
  'exposed',
  'live wire',
  'collapsed',
  'collapse',
  'burst',
  'flood',
  'accident',
  'injury',
  'unsafe',
]
const HIGH_SIGNALS = ['large', 'deep', 'continuous', 'overflowing', 'entire', 'blocked', 'several days', 'major']
const LOW_SIGNALS = ['small', 'minor', 'slight', 'cosmetic']

function hashText(text: string): number {
  let hash = 0
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash << 5) - hash + text.charCodeAt(index)
    hash |= 0
  }
  return Math.abs(hash)
}

function detectCategory(text: string, fallback: IssueCategory): IssueCategory {
  const normalized = text.toLowerCase()
  const scores = (Object.keys(CATEGORY_KEYWORDS) as IssueCategory[]).map((category) => {
    const keywords = CATEGORY_KEYWORDS[category]
    const score = keywords.reduce(
      (sum, keyword) => sum + (normalized.includes(keyword) ? (keyword.includes(' ') ? 3 : 2) : 0),
      0,
    )
    return { category, score }
  })
  scores.sort((a, b) => b.score - a.score)
  if (scores[0].score === 0) return fallback
  // "waterlog" is unambiguously a drainage symptom; plain "flood" is left to keyword scoring
  // so a burst supply pipe is not silently reclassified as a drainage defect.
  if (normalized.includes('waterlog')) {
    return 'drainage'
  }
  return scores[0].category
}

function detectSeverity(text: string, hasImage: boolean): { severity: Severity; safetyRisk: number } {
  const normalized = text.toLowerCase()
  const criticalHits = CRITICAL_SIGNALS.filter((signal) => normalized.includes(signal)).length
  const highHits = HIGH_SIGNALS.filter((signal) => normalized.includes(signal)).length
  const lowHits = LOW_SIGNALS.filter((signal) => normalized.includes(signal)).length
  const signal = hashText(text) % 9

  let severity: Severity = 'medium'
  if ((criticalHits >= 2 && highHits >= 1) || criticalHits >= 3) severity = 'critical'
  else if (criticalHits >= 1 || highHits >= 2 || (highHits >= 1 && signal > 4)) severity = 'high'
  else if (lowHits >= 1 && criticalHits === 0) severity = 'low'
  else if (signal <= 2 && highHits === 0) severity = 'low'

  if (hasImage && severity === 'low' && criticalHits === 0) severity = 'medium'

  const safetyRisk = {
    critical: 92,
    high: 76,
    medium: 54,
    low: 28,
  }[severity]
  return { severity, safetyRisk }
}

const SUMMARY: Record<IssueCategory, string> = {
  road_damage:
    'Road surface defect detected. Geometry and report language suggest a potential sub-base failure rather than isolated surface wear.',
  waste_management:
    'Waste accumulation signal detected. The report indicates a collection-capacity or scheduling failure at this location.',
  water_leakage:
    'Pressurized water loss signal detected. The described flow pattern indicates a supply-side pipeline defect requiring isolation.',
  streetlight_failure:
    'Lighting asset failure detected. Multiple-pole or feeder-level symptoms are possible if nearby reports share the same circuit.',
  drainage:
    'Drainage obstruction signal detected. The report indicates flow restriction with potential surface flooding and public access risk.',
  other:
    'Public-safety asset defect detected. The described failure presents a potential pedestrian or vehicle safety hazard.',
}

function crewForCategory(category: IssueCategory): CrewType {
  return CATEGORY_META[category].crewType
}

export async function classifyReportDraft(
  draft: ReportDraft,
  imageName?: string,
): Promise<AiClassification> {
  await sleep(1100 + (hashText(draft.description) % 650))
  const text = `${draft.description} ${draft.address}`
  const category = detectCategory(text, draft.category)
  const { severity, safetyRisk } = detectSeverity(text, Boolean(imageName))
  const confidence = 82 + (hashText(`${text}${imageName ?? ''}`) % 15)

  const signals = [
    `${category === draft.category ? 'Category selection confirmed' : 'Category reclassified from description'}`,
    severity === 'critical' ? 'Immediate-safety language present' : 'No immediate-safety confirmation',
    imageName ? 'Image attachment available for operator review' : 'Description-only assessment',
    `${draft.area} geospatial context applied`,
  ]

  return {
    category,
    severity,
    confidence,
    summary: SUMMARY[category],
    signals,
    suggestedCrew: crewForCategory(category),
    safetyRisk,
    source: 'demo-rules',
    imageName,
  }
}

export async function analyzeWithOptionalBackend(
  draft: ReportDraft,
  imageFile?: File | null,
): Promise<AiClassification> {
  const apiUrl = getApiUrl()
  if (apiUrl) {
    try {
      const body = new FormData()
      body.append('description', draft.description)
      body.append('category', draft.category)
      body.append('address', draft.address)
      body.append('area', draft.area)
      body.append('severity_hint', 'auto')
      if (imageFile) body.append('image', imageFile)
      const response = await fetch(`${apiUrl}/api/analyze`, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(15_000),
      })
      if (response.ok) {
        const payload = (await response.json()) as {
          category: IssueCategory
          severity: Severity
          confidence: number
          summary: string
          signals: string[]
          suggested_crew: CrewType
          safety_risk: number
          source: 'gemini' | 'demo-rules'
          model?: string | null
          notice?: string
        }
        return {
          category: payload.category,
          severity: payload.severity,
          confidence: Math.round(payload.confidence),
          summary: payload.summary,
          signals: payload.signals,
          suggestedCrew: payload.suggested_crew,
          safetyRisk: payload.safety_risk,
          source: payload.source,
          model: payload.model,
          notice: payload.notice,
          imageName: imageFile?.name,
        }
      }
    } catch {
      // The deterministic demo classifier is the intentional offline fallback.
    }
  }
  return classifyReportDraft({ ...draft, imageName: imageFile?.name }, imageFile?.name)
}
