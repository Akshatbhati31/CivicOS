import { useEffect, useMemo, useRef, useState } from 'react'
import * as L from 'leaflet'
import {
  Construction,
  Droplets,
  Layers,
  Lightbulb,
  LocateFixed,
  Trash2,
  TriangleAlert,
  Users,
  Waves,
} from 'lucide-react'
import { CATEGORY_META, CITY, SEVERITY_META, TEAMS } from '@/data/constants'
import type { CivicIssue, IssueCategory } from '@/data/types'
import { buildClusters } from '@/lib/intelligence'
import { cn } from '@/lib/utils'

const CATEGORY_ICONS: Record<IssueCategory, typeof Construction> = {
  road_damage: Construction,
  waste_management: Trash2,
  water_leakage: Droplets,
  streetlight_failure: Lightbulb,
  drainage: Waves,
  other: TriangleAlert,
}

const FILTERS: Array<{ id: IssueCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'road_damage', label: 'Roads' },
  { id: 'waste_management', label: 'Waste' },
  { id: 'water_leakage', label: 'Water' },
  { id: 'streetlight_failure', label: 'Lights' },
  { id: 'drainage', label: 'Drainage' },
  { id: 'other', label: 'Other' },
]

const TEAM_BASES: Record<string, [number, number]> = {
  'TEAM-RW-01': [12.9352, 77.6245],
  'TEAM-RW-02': [13.0358, 77.597],
  'TEAM-SN-01': [12.9121, 77.6446],
  'TEAM-UT-01': [12.9304, 77.6784],
  'TEAM-UT-02': [12.9569, 77.596],
  'TEAM-EL-01': [12.9784, 77.6408],
  'TEAM-GN-01': [12.9716, 77.5946],
  'TEAM-UT-03': [12.9698, 77.7499],
}

const CITY_BOUNDARY: Array<[number, number]> = [
  [13.077, 77.54],
  [13.058, 77.708],
  [12.992, 77.781],
  [12.877, 77.732],
  [12.828, 77.632],
  [12.891, 77.548],
  [13.005, 77.522],
]

export function CityMap({
  issues,
  selectedId,
  onSelect,
  className,
  initialZoom = 12,
  compact = false,
  fitOnMount = false,
}: {
  issues: CivicIssue[]
  selectedId?: string | null
  onSelect: (issue: CivicIssue) => void
  className?: string
  initialZoom?: number
  compact?: boolean
  fitOnMount?: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onSelectRef = useRef(onSelect)
  onSelectRef.current = onSelect
  const mapRef = useRef<L.Map | null>(null)
  const layerRef = useRef<L.LayerGroup | null>(null)
  const hotspotsRef = useRef<L.LayerGroup | null>(null)
  const teamsRef = useRef<L.LayerGroup | null>(null)
  const [category, setCategory] = useState<IssueCategory | 'all'>('all')
  const [showHotspots, setShowHotspots] = useState(true)
  const [showTeams, setShowTeams] = useState(false)

  const visibleIssues = useMemo(
    () => issues.filter((issue) => category === 'all' || issue.category === category),
    [issues, category],
  )

  const openIssues = useMemo(
    () => visibleIssues.filter((issue) => issue.status !== 'Resolved'),
    [visibleIssues],
  )

  const clusters = useMemo(
    () => buildClusters(openIssues).slice(0, 5),
    [openIssues],
  )

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [CITY.center.lat, CITY.center.lng],
      zoom: initialZoom,
      zoomControl: false,
      attributionControl: true,
      preferCanvas: true,
    })
    L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
      subdomains: 'abcd',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map)

    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.polygon(CITY_BOUNDARY, {
      color: '#0D9488',
      weight: 1.5,
      opacity: 0.36,
      dashArray: '4 7',
      fillColor: '#0D9488',
      fillOpacity: 0.025,
      interactive: false,
    }).addTo(map)

    layerRef.current = L.layerGroup().addTo(map)
    hotspotsRef.current = L.layerGroup().addTo(map)
    teamsRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 120)
    return () => {
      window.clearTimeout(resizeTimer)
      map.remove()
      mapRef.current = null
      layerRef.current = null
      hotspotsRef.current = null
      teamsRef.current = null
    }
  }, [initialZoom])

  useEffect(() => {
    const map = mapRef.current
    const layer = layerRef.current
    if (!map || !layer) return
    layer.clearLayers()
    for (const issue of visibleIssues) {
      const color = SEVERITY_META[issue.severity].color
      const isSelected = issue.id === selectedId
      const isResolved = issue.status === 'Resolved'
      const marker = L.marker([issue.location.lat, issue.location.lng], {
        icon: L.divIcon({
          className: 'civic-map-marker',
          html: `<div class="map-marker-core ${isSelected ? 'is-selected' : ''}" style="color:${color};opacity:${isResolved ? 0.48 : 1}"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
        zIndexOffset: isSelected ? 1000 : SEVERITY_META[issue.severity].rank * 100,
        riseOnHover: true,
      })
      marker.on('click', () => onSelectRef.current(issue))
      marker.bindTooltip(
        `<div style="min-width:190px"><div style="font-family:JetBrains Mono,monospace;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:${color};margin-bottom:5px">${issue.id} · ${SEVERITY_META[issue.severity].label}</div><div style="color:#f8fafc;font-size:13px;font-weight:500;line-height:1.4;margin-bottom:4px">${issue.title}</div><div style="color:#94a3b8;font-size:12px">${issue.location.area} · ${issue.status}</div></div>`,
        {
          direction: 'top',
          offset: [0, -9],
          opacity: 1,
          className: 'civic-map-tooltip',
        },
      )
      layer.addLayer(marker)
    }

    if (!selectedId || fitOnMount) {
      const points = visibleIssues.map(
        (issue) => [issue.location.lat, issue.location.lng] as [number, number],
      )
      if (points.length) {
        map.fitBounds(L.latLngBounds(points).pad(0.08), {
          animate: true,
          duration: 0.6,
          maxZoom: fitOnMount ? 13 : 14,
        })
      }
    }
  }, [selectedId, visibleIssues, fitOnMount])

  useEffect(() => {
    const layer = hotspotsRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showHotspots) return
    const palette: Record<string, string> = {
      road_damage: '#38BDF8',
      waste_management: '#34D399',
      water_leakage: '#818CF8',
      streetlight_failure: '#FBBF24',
      drainage: '#FB7185',
      other: '#A78BFA',
    }
    for (const cluster of clusters) {
      const color = palette[cluster.category]
      L.circle([cluster.lat, cluster.lng], {
        radius: compact ? 520 : 680,
        color,
        weight: 1,
        opacity: 0.24,
        fillColor: color,
        fillOpacity: 0.048,
        dashArray: '2 6',
        interactive: false,
      }).addTo(layer)
      L.marker([cluster.lat + 0.006, cluster.lng], {
        icon: L.divIcon({
          className: 'risk-zone-label',
          html: `<span style="color:${color}">${cluster.count} SIGNALS · ${cluster.area.toUpperCase()}</span>`,
          iconSize: [150, 14],
          iconAnchor: [0, 7],
        }),
        interactive: false,
      }).addTo(layer)
    }
    if (clusters.length > 1) {
      L.polyline(
        clusters.map((cluster) => [cluster.lat, cluster.lng] as [number, number]),
        {
          color: '#38BDF8',
          weight: 0.7,
          opacity: 0.17,
          dashArray: '3 9',
          interactive: false,
        },
      ).addTo(layer)
    }
  }, [clusters, compact, showHotspots])

  useEffect(() => {
    const layer = teamsRef.current
    if (!layer) return
    layer.clearLayers()
    if (!showTeams) return
    for (const team of TEAMS) {
      const coordinates = TEAM_BASES[team.id]
      if (!coordinates) continue
      const marker = L.marker(coordinates, {
        icon: L.divIcon({
          className: 'civic-map-marker',
          html: `<div class="team-marker" style="color:${team.color}">${team.crewType.slice(0, 2).toUpperCase()}</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      })
      marker.bindTooltip(
        `<div style="min-width:180px"><div style="color:${team.color};font-family:JetBrains Mono,monospace;font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px">${team.status}</div><div style="color:#f8fafc;font-size:13px;font-weight:500">${team.name}</div><div style="color:#94a3b8;font-size:12px;margin-top:3px">${team.crewType} · ${team.crewSize} crew · ${team.utilization}% utilised</div></div>`,
        { direction: 'top', offset: [0, -10], opacity: 1, className: 'civic-map-tooltip' },
      )
      layer.addLayer(marker)
    }
  }, [showTeams])

  const recenter = () => {
    const map = mapRef.current
    if (!map) return
    if (visibleIssues.length) {
      map.fitBounds(
        L.latLngBounds(
          visibleIssues.map(
            (issue) => [issue.location.lat, issue.location.lng] as [number, number],
          ),
        ).pad(0.08),
        { animate: true, duration: 0.7 },
      )
    } else {
      map.flyTo([CITY.center.lat, CITY.center.lng], initialZoom, { duration: 0.7 })
    }
  }

  return (
    <div className={cn('relative isolate h-full w-full overflow-hidden rounded-xl bg-[#EFEDE7]', className)}>
      <div ref={containerRef} className="absolute inset-0 z-0" aria-label="Interactive city map" />

      <div className="absolute left-3 top-3 z-[500] flex max-w-[calc(100%-128px)] items-center gap-1 overflow-x-auto rounded-full border border-[#E6E4DD] bg-white/92 p-1 shadow-panel backdrop-blur-xl">
        {FILTERS.map((filter) => {
          const active = category === filter.id
          const Icon =
            filter.id === 'all' ? Layers : CATEGORY_ICONS[filter.id as IssueCategory]
          const color =
            filter.id === 'all' ? '#0D9488' : CATEGORY_META[filter.id as IssueCategory].color
          const count =
            filter.id === 'all'
              ? issues.length
              : issues.filter((issue) => issue.category === filter.id).length
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => setCategory(filter.id)}
              className={cn(
                'flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 font-medium transition-all',
                active
                  ? 'bg-[#141413] text-white'
                  : 'text-[#57534E] hover:bg-[#F6F5F0] hover:text-[#141413]',
              )}
              title={`${filter.label} · ${count} reports`}
            >
              <Icon className="h-3.5 w-3.5" style={{ color: active ? color : undefined }} />
              <span className="text-[12px]">{filter.label}</span>
              {active && (
                <span className="font-mono text-[11px] text-white/80">{count}</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="absolute right-3 top-3 z-[500] flex items-center gap-1 rounded-full border border-[#E6E4DD] bg-white/92 p-1 shadow-panel backdrop-blur-xl">
        <button
          type="button"
          onClick={() => setShowHotspots((current) => !current)}
          title="Toggle intelligence hotspots"
          className={cn(
            'grid h-7 w-7 place-items-center rounded-full transition',
            showHotspots
              ? 'bg-[#0D9488]/15 text-[#0D9488]'
              : 'text-[#57534E] hover:bg-[#F6F5F0] hover:text-[#141413]',
          )}
        >
          <Layers className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setShowTeams((current) => !current)}
          title="Toggle field crew positions"
          className={cn(
            'grid h-7 w-7 place-items-center rounded-full transition',
            showTeams
              ? 'bg-[#0D9488]/15 text-[#0D9488]'
              : 'text-[#57534E] hover:bg-[#F6F5F0] hover:text-[#141413]',
          )}
        >
          <Users className="h-3.5 w-3.5" />
        </button>
        <span className="mx-0.5 h-4 w-px bg-[#E6E4DD]" />
        <button
          type="button"
          onClick={recenter}
          title="Fit map to visible reports"
          className="grid h-7 w-7 place-items-center rounded-full text-[#57534E] transition hover:bg-[#F6F5F0] hover:text-[#141413]"
        >
          <LocateFixed className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="absolute bottom-3 left-3 z-[500] hidden items-center gap-3.5 rounded-full border border-[#E6E4DD] bg-white/92 px-3.5 py-1.5 shadow-panel backdrop-blur-xl sm:flex">
        <span className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#E11D48]/60" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-[#E11D48]" />
          </span>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#141413]">
            {openIssues.length} active signals
          </span>
        </span>
        <span className="h-3.5 w-px bg-[#E6E4DD]" />
        {(['critical', 'high', 'medium', 'low'] as const).map((severity) => (
          <span key={severity} className="flex items-center gap-1.5">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: SEVERITY_META[severity].color }}
            />
            <span className="text-[12px] capitalize text-[#57534E]">{severity}</span>
          </span>
        ))}
      </div>

      <div className="absolute bottom-3 right-12 z-[500] hidden rounded-full border border-[#E6E4DD] bg-white/90 px-3 py-1 font-mono text-[11px] tracking-[0.04em] text-[#57534E] shadow-sm backdrop-blur-md md:block">
        {CITY.center.lat.toFixed(4)}° N · {CITY.center.lng.toFixed(4)}° E
      </div>
    </div>
  )
}
