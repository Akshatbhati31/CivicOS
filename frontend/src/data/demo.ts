import {
  addHours,
  addMinutes,
  format,
  startOfDay,
  subDays,
} from 'date-fns'
import {
  AREAS,
  CATEGORY_META,
  CATEGORY_ORDER,
  CITY,
  TEAMS,
} from './constants'
import type {
  CivicIssue,
  CrewType,
  IssueCategory,
  IssueLocation,
  IssueStatus,
  NotificationItem,
  Severity,
  TrendPoint,
} from './types'

function mulberry32(seed: number) {
  return function random() {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rng = mulberry32(0xc17c0de)

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]
}

function between(min: number, max: number): number {
  return min + rng() * (max - min)
}

function weightedPick<T extends string>(weights: Array<[T, number]>): T {
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0)
  let cursor = rng() * total
  for (const [value, weight] of weights) {
    cursor -= weight
    if (cursor <= 0) return value
  }
  return weights[weights.length - 1][0]
}

const AREA_COUNTS: Record<string, number> = {
  Bellandur: 14,
  Whitefield: 14,
  Koramangala: 13,
  'HSR Layout': 12,
  Indiranagar: 11,
  Jayanagar: 11,
  Hebbal: 10,
  Yeshwanthpur: 9,
  Shantinagar: 11,
  Malleshwaram: 9,
  'Electronic City': 8,
  Marathahalli: 11,
}

const CATEGORY_BIAS: Record<string, Array<[IssueCategory, number]>> = {
  Bellandur: [
    ['drainage', 36],
    ['water_leakage', 18],
    ['road_damage', 18],
    ['waste_management', 12],
    ['streetlight_failure', 8],
    ['other', 8],
  ],
  Whitefield: [
    ['road_damage', 35],
    ['streetlight_failure', 16],
    ['drainage', 15],
    ['water_leakage', 12],
    ['waste_management', 12],
    ['other', 10],
  ],
  Koramangala: [
    ['road_damage', 30],
    ['waste_management', 26],
    ['streetlight_failure', 14],
    ['water_leakage', 12],
    ['drainage', 10],
    ['other', 8],
  ],
  'HSR Layout': [
    ['waste_management', 32],
    ['road_damage', 22],
    ['drainage', 16],
    ['streetlight_failure', 12],
    ['water_leakage', 10],
    ['other', 8],
  ],
  Indiranagar: [
    ['streetlight_failure', 28],
    ['road_damage', 24],
    ['waste_management', 20],
    ['water_leakage', 12],
    ['drainage', 8],
    ['other', 8],
  ],
  Jayanagar: [
    ['road_damage', 26],
    ['streetlight_failure', 22],
    ['waste_management', 20],
    ['water_leakage', 12],
    ['drainage', 12],
    ['other', 8],
  ],
  Hebbal: [
    ['water_leakage', 26],
    ['road_damage', 26],
    ['drainage', 18],
    ['waste_management', 12],
    ['streetlight_failure', 10],
    ['other', 8],
  ],
  Yeshwanthpur: [
    ['waste_management', 30],
    ['road_damage', 24],
    ['drainage', 16],
    ['water_leakage', 12],
    ['streetlight_failure', 10],
    ['other', 8],
  ],
  Shantinagar: [
    ['waste_management', 28],
    ['road_damage', 24],
    ['streetlight_failure', 18],
    ['drainage', 12],
    ['water_leakage', 10],
    ['other', 8],
  ],
  Malleshwaram: [
    ['streetlight_failure', 26],
    ['road_damage', 26],
    ['waste_management', 20],
    ['water_leakage', 10],
    ['drainage', 8],
    ['other', 10],
  ],
  'Electronic City': [
    ['road_damage', 38],
    ['waste_management', 20],
    ['streetlight_failure', 16],
    ['water_leakage', 10],
    ['drainage', 10],
    ['other', 6],
  ],
  Marathahalli: [
    ['road_damage', 32],
    ['water_leakage', 20],
    ['drainage', 18],
    ['waste_management', 14],
    ['streetlight_failure', 10],
    ['other', 6],
  ],
}

const ROADS: Record<string, string[]> = {
  Bellandur: ['Outer Ring Road', 'Bellandur Lake Road', 'Green Glen Layout', 'Kaikondrahalli Road'],
  Whitefield: ['Old Airport Road', 'ITPL Main Road', 'Varthur Road', 'Hope Farm Junction'],
  Koramangala: ['80 Feet Road', '5th Block Main Road', 'Sarjapur Road', 'Sony World Junction'],
  'HSR Layout': ['27th Main Road', 'Sector 2 Market Street', 'Agara Lake Road', '14th Main'],
  Indiranagar: ['100 Feet Road', '12th Main Road', 'CMH Road', 'Domlur Link Road'],
  Jayanagar: ['11th Main Road', '4th Block Road', 'Jayadeva Flyover Link', 'South End Road'],
  Hebbal: ['Bellary Road', 'Hebbal Flyover Link', 'Nagawara Main Road', 'Esteem Mall Junction'],
  Yeshwanthpur: ['Tumkur Road', 'Yeshwanthpur Industrial Road', 'Sankey Road', 'Goraguntepalya Road'],
  Shantinagar: ['Richmond Road', 'Double Road', 'Lalbagh Road', 'Langford Road'],
  Malleshwaram: ['Sampige Road', 'Margosa Road', '8th Cross Road', '17th Cross Road'],
  'Electronic City': ['Hosur Road', 'Electronic City Phase 1', 'Neeladri Road', 'Bommasandra Link'],
  Marathahalli: ['Marathahalli Bridge', 'Outer Ring Road', 'Kundalahalli Gate', 'AECS Layout Road'],
}

const TITLES: Record<IssueCategory, string[]> = {
  road_damage: [
    'Deep pothole cluster on service road',
    'Structural asphalt failure near junction',
    'Road edge collapse beside storm drain',
    'Repeated surface damage after resurfacing',
    'Hazardous crater in high-traffic lane',
    'Transverse cracking across carriageway',
  ],
  waste_management: [
    'Overflowing bins at market entrance',
    'Illegal dumping along stormwater drain',
    'Uncollected commercial waste blocking footpath',
    'Construction debris obstructing service lane',
    'Sanitation blackspot near bus stop',
    'Waste collection point exceeding capacity',
  ],
  water_leakage: [
    'Main line leak flooding carriageway',
    'Continuous water loss at valve chamber',
    'Pipe burst eroding road shoulder',
    'Pressurized leak beside residential block',
    'Contaminated seepage from damaged main',
    'Distribution line failure at junction',
  ],
  streetlight_failure: [
    'Five consecutive streetlights offline',
    'Dark pedestrian corridor near school',
    'Flickering high-mast light at junction',
    'Damaged pole exposing live wiring',
    'Unlit bus stop stretch after 8 PM',
    'Circuit fault across three poles',
  ],
  drainage: [
    'Blocked storm drain causing flash flooding',
    'Silted culvert overflowing into road',
    'Open drain collapse beside footpath',
    'Rainwater backflow into low-lying lane',
    'Drain wall failure exposing utility line',
    'Stormwater channel obstructed by debris',
  ],
  other: [
    'Broken pedestrian guardrail near school',
    'Damaged footpath slab over utility duct',
    'Unsafe manhole cover at intersection',
    'Collapsed retaining wall on access road',
    'Exposed cable duct on public walkway',
    'Damaged pedestrian crossing signal',
  ],
}

const DESCRIPTIONS: Record<IssueCategory, string[]> = {
  road_damage: [
    'The road surface has broken apart across a width of roughly two metres. Water is collecting inside the depression and vehicles are swerving into the adjacent lane to avoid it.',
    'Repeated patching has failed within weeks. The affected section is at the braking zone of a busy junction where two-wheelers are most exposed.',
    'A section of the road edge has collapsed next to the storm drain. The remaining asphalt is unsupported and continues to crumble after each rain event.',
  ],
  waste_management: [
    'Bins have been overflowing for several days and waste is now spreading across the footpath. Pedestrians are stepping into the road to pass the location.',
    'Mixed household and commercial waste is being dumped along the drain. Leachate is entering the stormwater channel and the pile is attracting animals.',
    'The collection point is receiving far more waste than its capacity. Spillage is blocking the service lane and creating a public health concern.',
  ],
  water_leakage: [
    'Water has been flowing continuously across the carriageway for several hours. The source appears to be a damaged distribution line below the footpath.',
    'A pressurized leak is washing away the road shoulder and undermining the pavement. Supply pressure in nearby buildings has also dropped.',
    'The valve chamber is submerged and water is seeping into a low-lying compound. The leak has increased noticeably since this morning.',
  ],
  streetlight_failure: [
    'An entire stretch is unlit after sunset. Residents report that the corridor is unsafe for pedestrians and has poor visibility for approaching traffic.',
    'The light flickers intermittently and then goes dark for long periods. The pole is opposite a school gate and is used by children every morning.',
    'A junction high-mast pole is completely dark. Multiple feeder poles appear to be affected by the same circuit fault.',
  ],
  drainage: [
    'Stormwater cannot drain and is flooding the road up to the service lane. The grate is covered by debris and the upstream chamber appears blocked.',
    'A culvert has silted up and is overflowing into the adjacent lane after rainfall. There is visible erosion around the culvert wall.',
    'The side wall of an open drain has collapsed over the footpath. Reinforcement is exposed and the remaining section is unstable.',
  ],
  other: [
    'A pedestrian guardrail has broken and shifted into the walking path. The location is close to a school crossing and needs a temporary barrier.',
    'A footpath slab has collapsed over a utility duct, leaving an open gap beside a busy pedestrian route.',
    'The manhole cover sits above the frame and moves when traffic passes. It has been marked by residents with a makeshift cone.',
  ],
}

const ANALYSIS: Record<IssueCategory, string> = {
  road_damage:
    'Surface degradation is consistent with sub-base failure rather than isolated surface wear. Geometry and repeated patching suggest the failure will recur unless the foundation is repaired.',
  waste_management:
    'Waste volume and accumulation pattern indicate a collection-capacity mismatch at this location. Nearby reports share the same pickup window and may be consolidated into one route intervention.',
  water_leakage:
    'Continuous flow and pavement erosion indicate a pressurized supply-side fault. The visual footprint suggests the leak is progressing and should be isolated before road damage accelerates.',
  streetlight_failure:
    'Multiple dark fixtures in close proximity point to a shared feeder or circuit fault. The pedestrian exposure score is elevated because the affected segment has poor alternative lighting.',
  drainage:
    'Standing water and silt buildup indicate a downstream flow restriction. The report is spatially consistent with a recurring blockage pattern in the surrounding catchment.',
  other:
    'The asset defect presents a direct pedestrian safety risk. Damage geometry suggests structural displacement rather than cosmetic wear.',
}

const CLASSIFICATION: Record<IssueCategory, string[]> = {
  road_damage: ['Road surface failure', 'Sub-base erosion', 'Pothole cluster'],
  waste_management: ['Waste overflow', 'Collection gap', 'Sanitation hazard'],
  water_leakage: ['Distribution leak', 'Pipeline failure', 'Water loss'],
  streetlight_failure: ['Feeder outage', 'Lighting asset fault', 'Electrical hazard'],
  drainage: ['Storm drain blockage', 'Culvert obstruction', 'Drainage failure'],
  other: ['Public safety asset', 'Pedestrian hazard', 'Structural defect'],
}

const TAGS: Record<IssueCategory, string[]> = {
  road_damage: ['high traffic', 'surface fatigue', 'rain exposure'],
  waste_management: ['public health', 'footpath obstruction', 'collection gap'],
  water_leakage: ['water loss', 'pavement erosion', 'supply pressure'],
  streetlight_failure: ['after dark', 'pedestrian safety', 'feeder circuit'],
  drainage: ['flood risk', 'silt buildup', 'catchment'],
  other: ['pedestrian safety', 'asset damage', 'public access'],
}

const SENSORS = ['Citizen app', 'Citizen app', 'Citizen app', 'Field crew', 'IoT sensor']
const REPORTER_NAMES = [
  'Aarav Sharma',
  'Meera Nair',
  'Rohan Verma',
  'Ananya Rao',
  'Kabir Singh',
  'Sara Thomas',
  'Dev Patel',
  'Nisha Kulkarni',
  'Arjun Menon',
  'Priya Shetty',
  'Vikram Joshi',
  'Ishita Reddy',
]

function chooseSeverity(category: IssueCategory): Severity {
  const criticalBoost = category === 'drainage' || category === 'water_leakage' ? 2 : 0
  return weightedPick<Severity>([
    ['critical', 5 + criticalBoost],
    ['high', 23],
    ['medium', 44],
    ['low', 28],
  ])
}

function chooseStatus(daysAgo: number, severity: Severity): IssueStatus {
  if (severity === 'critical' && daysAgo > 3) {
    return weightedPick<IssueStatus>([
      ['In Progress', 42],
      ['Assigned', 24],
      ['Resolved', 20],
      ['Verified', 14],
    ])
  }
  if (daysAgo <= 2) {
    return weightedPick<IssueStatus>([
      ['Reported', 66],
      ['Verified', 30],
      ['Assigned', 4],
    ])
  }
  if (daysAgo <= 5) {
    return weightedPick<IssueStatus>([
      ['Verified', 32],
      ['Assigned', 31],
      ['In Progress', 20],
      ['Reported', 9],
      ['Resolved', 8],
    ])
  }
  if (daysAgo <= 10) {
    return weightedPick<IssueStatus>([
      ['Assigned', 27],
      ['In Progress', 32],
      ['Resolved', 27],
      ['Verified', 14],
    ])
  }
  if (daysAgo <= 20) {
    return weightedPick<IssueStatus>([
      ['In Progress', 22],
      ['Resolved', 52],
      ['Assigned', 14],
      ['Verified', 12],
    ])
  }
  return weightedPick<IssueStatus>([
    ['Resolved', 77],
    ['In Progress', 10],
    ['Assigned', 8],
    ['Verified', 5],
  ])
}

function teamForCrew(crewType: CrewType): string {
  const matching = TEAMS.filter((team) => team.crewType === crewType)
  return pick(matching).id
}

function severityScore(severity: Severity): number {
  const base = {
    critical: [87, 98],
    high: [68, 86],
    medium: [43, 67],
    low: [18, 42],
  }[severity]
  return Math.round(between(base[0], base[1]))
}

const EXPOSURE: Record<IssueCategory, string[]> = {
  road_damage: ['High-speed arterial', 'School route', 'Transit corridor', 'Market access road'],
  waste_management: ['Pedestrian market', 'Residential block', 'Bus stop catchment', 'Drain catchment'],
  water_leakage: ['Residential supply', 'Commercial high street', 'Transit junction', 'Mixed-use block'],
  streetlight_failure: ['School corridor', 'Pedestrian underpass', 'Bus stop', 'Night-shift route'],
  drainage: ['Low-lying homes', 'Commercial basement', 'Lake catchment', 'Transit corridor'],
  other: ['School crossing', 'Pedestrian footpath', 'Transit access', 'Public plaza'],
}

function makeIssue(index: number, areaName: string, category: IssueCategory): CivicIssue {
  const area = AREAS.find((entry) => entry.name === areaName)!
  const now = new Date()
  const daysAgo = Math.floor(Math.pow(rng(), 1.18) * 30)
  const severity = chooseSeverity(category)
  const status = chooseStatus(daysAgo, severity)
  const baseDate = subDays(startOfDay(now), daysAgo)
  const generatedReportTime = addMinutes(baseDate, Math.floor(between(6 * 60, 21 * 60)))
  const reportedAt =
    generatedReportTime.getTime() > now.getTime() - 10 * 60 * 1000
      ? addMinutes(now, -Math.floor(between(12, 240)))
      : generatedReportTime
  const meta = CATEGORY_META[category]
  const id = `CIV-${2481 + index}`
  const title = pick(TITLES[category])
  const description = pick(DESCRIPTIONS[category])
  const road = pick(ROADS[areaName])
  const address = `${Math.floor(between(1, 180))}, ${road}, ${areaName}`
  const spread = category === 'drainage' || category === 'water_leakage' ? 0.005 : 0.007
  const intensity = severity === 'critical' ? 1.2 : severity === 'high' ? 1.1 : 1
  const affectedPeople = Math.round(
    {
      critical: between(12000, 34000),
      high: between(3500, 13000),
      medium: between(900, 4200),
      low: between(120, 800),
    }[severity] * area.density,
  )
  const safetyRisk = Math.round(
    between(
      severity === 'critical' ? 88 : severity === 'high' ? 68 : severity === 'medium' ? 41 : 18,
      severity === 'critical' ? 99 : severity === 'high' ? 87 : severity === 'medium' ? 67 : 42,
    ),
  )
  const score = severityScore(severity)
  const confidence = Math.round(between(84, 98))
  const cost =
    between(meta.costRange[0], meta.costRange[1]) * (0.82 + score / 220) * intensity
  const hours = Math.round(
    between(meta.hourRange[0], meta.hourRange[1]) * (0.85 + score / 240) * intensity,
  )
  const slaHours = {
    critical: 6,
    high: 24,
    medium: 48,
    low: 96,
  }[severity]

  let resolvedAt: string | undefined
  let updatedAt = new Date(
    Math.min(
      addHours(reportedAt, between(0.2, Math.min(20, Math.max(0.5, daysAgo * 24 * 0.7)))).getTime(),
      now.getTime() - 60 * 1000,
    ),
  )
  if (status === 'Resolved') {
    const maxHours = Math.max(2, daysAgo * 24 - 1)
    resolvedAt = new Date(
      Math.min(
        addHours(reportedAt, between(2, Math.min(maxHours, slaHours * between(0.9, 4.2)))).getTime(),
        now.getTime() - 30 * 60 * 1000,
      ),
    ).toISOString()
    updatedAt = new Date(resolvedAt)
  }

  const assignedTeamId =
    status === 'Reported' || status === 'Verified'
      ? undefined
      : severity === 'critical'
        ? teamForCrew(category === 'other' ? 'General' : meta.crewType)
        : teamForCrew(category === 'other' ? 'General' : meta.crewType)

  const reporterType = weightedPick([
    ['Citizen', 72],
    ['Field crew', 16],
    ['IoT sensor', 12],
  ])
  const reporterName =
    reporterType === 'Citizen'
      ? pick(REPORTER_NAMES)
      : reporterType === 'Field crew'
        ? `${areaName} field unit`
        : pick(SENSORS)

  const tags = [...TAGS[category]]
  if (area.zone === 'East') tags.push('east corridor')
  if (severity === 'critical') tags.push('urgent response')

  const notes: CivicIssue['notes'] = [
    {
      id: `${id}-n1`,
      author: 'URBANTIQ Vision',
      message: `Classified as ${pick(CLASSIFICATION[category]).toLowerCase()} with ${confidence}% confidence. Severity assessed at ${score}/100 from visual and geospatial signals.`,
      createdAt: format(addMinutes(reportedAt, 2), "yyyy-MM-dd'T'HH:mm:ss"),
      kind: 'ai',
    },
  ]

  if (assignedTeamId) {
    const team = TEAMS.find((entry) => entry.id === assignedTeamId)!
    notes.push({
      id: `${id}-n2`,
      author: 'Dispatch automation',
      message: `${team.name} assigned based on crew fit and proximity to ${areaName}.`,
      createdAt: format(addHours(reportedAt, 4), "yyyy-MM-dd'T'HH:mm:ss"),
      kind: 'assignment',
    })
  }

  if (status === 'In Progress') {
    notes.push({
      id: `${id}-n3`,
      author: 'Field operations',
      message: 'Site inspection complete. Crew is mobilised and work order is active.',
      createdAt: format(updatedAt, "yyyy-MM-dd'T'HH:mm:ss"),
      kind: 'status',
    })
  }

  if (status === 'Resolved' && resolvedAt) {
    notes.push({
      id: `${id}-n3`,
      author: 'Field operations',
      message: pick([
        'Repair verified on site. Asset returned to service and location cleared.',
        'Intervention completed. Follow-up sensor readings are within the expected range.',
        'Work order closed after photographic verification and site inspection.',
      ]),
      createdAt: resolvedAt,
      kind: 'status',
    })
  }

  const location: IssueLocation = {
    lat: area.lat + between(-spread, spread),
    lng: area.lng + between(-spread, spread),
    address,
    area: areaName,
    ward: area.ward,
    zone: area.zone,
  }

  return {
    id,
    title: severity === 'critical' ? `${title} — urgent` : title,
    description,
    category,
    severity,
    status,
    reportedAt: reportedAt.toISOString(),
    updatedAt: new Date(updatedAt).toISOString(),
    resolvedAt,
    location,
    reporter: { name: reporterName, type: reporterType },
    ai: {
      severityScore: score,
      confidence,
      classification: pick(CLASSIFICATION[category]),
      analysis: ANALYSIS[category],
      tags,
      evidence: [
        `Visual severity score ${score}/100`,
        `${confidence}% classification confidence`,
        `${affectedPeople.toLocaleString('en-IN')} people in estimated impact radius`,
      ],
      predicted: true,
    },
    impact: {
      safetyRisk,
      affectedPeople,
      exposure: pick(EXPOSURE[category]),
    },
    estimate: {
      cost: Math.round(cost / 5000) * 5000,
      hours,
      crewType: category === 'other' ? 'General' : meta.crewType,
      slaHours,
    },
    assignedTeamId,
    image: index % 2 === 0 ? meta.imageA : meta.imageB,
    notes,
    source: 'demo',
  }
}

export function createDemoIssues(): CivicIssue[] {
  const issues: CivicIssue[] = []
  let index = 0
  for (const area of AREAS) {
    const count = AREA_COUNTS[area.name] ?? 10
    const bias = CATEGORY_BIAS[area.name]
    for (let item = 0; item < count; item += 1) {
      const category = weightedPick(bias)
      issues.push(makeIssue(index, area.name, category))
      index += 1
    }
  }
  return issues.sort((a, b) => new Date(b.reportedAt).getTime() - new Date(a.reportedAt).getTime())
}

export const DEMO_ISSUES = createDemoIssues()

export const CATEGORY_TOTALS = CATEGORY_ORDER.map((category) => ({
  category,
  label: CATEGORY_META[category].label,
  value: DEMO_ISSUES.filter((issue) => issue.category === category).length,
  color: CATEGORY_META[category].color,
}))

export function buildTrend(days = 30): TrendPoint[] {
  const now = new Date()
  return Array.from({ length: days }, (_, index) => {
    const date = subDays(startOfDay(now), days - 1 - index)
    const next = addHours(date, 24)
    const dayIssues = DEMO_ISSUES.filter((issue) => {
      const reported = new Date(issue.reportedAt)
      return reported >= date && reported < next
    })
    const resolved = DEMO_ISSUES.filter((issue) => {
      if (!issue.resolvedAt) return false
      const resolvedDate = new Date(issue.resolvedAt)
      return resolvedDate >= date && resolvedDate < next
    })
    const critical = dayIssues.filter((issue) => issue.severity === 'critical').length
    return {
      date: date.toISOString(),
      label: format(date, 'd MMM'),
      reported: dayIssues.length,
      resolved: resolved.length,
      critical,
      avgResponse: Math.round(between(5, 18) * 10) / 10,
    }
  })
}

export const DEMO_TREND = buildTrend(30)

export const DEMO_UNAVAILABLE_TEAMS: string[] = TEAMS.filter(
  (team) => team.status === 'Off shift',
).map((team) => team.id)

export const DEMO_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Critical drainage cluster escalating',
    description: 'Bellandur catchment has 6 linked reports in the last 72 hours.',
    time: '8 min ago',
    severity: 'critical',
    read: false,
    href: '/dashboard/intelligence',
  },
  {
    id: 'notif-2',
    title: 'Roadworks Alpha approaching capacity',
    description: 'Crew utilisation is at 78%. Two high-priority jobs are queued.',
    time: '26 min ago',
    severity: 'high',
    read: false,
    href: '/dashboard/optimizer',
  },
  {
    id: 'notif-3',
    title: 'AI analysis complete',
    description: '32 new reports were classified and geo-matched this morning.',
    time: '1 hr ago',
    severity: 'info',
    read: false,
    href: '/dashboard/reports',
  },
  {
    id: 'notif-4',
    title: 'SLA risk: 4 issues',
    description: 'Four verified issues will breach SLA within the next 6 hours.',
    time: '2 hrs ago',
    severity: 'high',
    read: true,
    href: '/dashboard/reports',
  },
  {
    id: 'notif-5',
    title: 'Demo telemetry refreshed',
    description: 'The city data layer is running on deterministic demo data.',
    time: '3 hrs ago',
    severity: 'info',
    read: true,
    href: '/dashboard/settings',
  },
]

export const CITY_HEADER = {
  city: CITY.name,
  area: CITY.area,
  code: CITY.code,
  date: new Date(),
}
