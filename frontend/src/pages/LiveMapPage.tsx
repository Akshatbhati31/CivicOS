import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Crosshair,
  Download,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  Users,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { LiveTag, SeverityPill } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { CityMap } from '@/components/map/CityMap'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, CITY } from '@/data/constants'
import { buildClusters } from '@/lib/intelligence'
import {
  cn,
  downloadCsv,
  formatNumber,
  priorityScore,
  relativeTime,
} from '@/lib/utils'

export function LiveMapPage() {
  const { issues, teams, notify } = useCivicData()
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)
  const [lastSync, setLastSync] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)

  const open = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved'),
    [issues],
  )
  const priorityQueue = useMemo(
    () =>
      [...open]
        .sort((a, b) => priorityScore(b) - priorityScore(a))
        .slice(0, 8),
    [open],
  )
  const clusters = useMemo(() => buildClusters(open).slice(0, 4), [open])
  const availableTeams = teams.filter((team) => team.status !== 'Off shift')
  const critical = open.filter((issue) => issue.severity === 'critical')
  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId) ?? null

  const refresh = () => {
    setRefreshing(true)
    window.setTimeout(() => {
      setLastSync(new Date())
      setRefreshing(false)
      notify({
        title: 'Map telemetry refreshed',
        description: 'Deterministic demo positions and cluster overlays are back in sync.',
        tone: 'success',
      })
    }, 850)
  }

  const exportSignals = () => {
    downloadCsv('civicos-map-signals.csv', [
      [
        'Report ID',
        'Title',
        'Category',
        'Severity',
        'Status',
        'Area',
        'Ward',
        'Latitude',
        'Longitude',
        'Priority',
        'Reported at',
      ],
      ...open.map((issue) => [
        issue.id,
        issue.title,
        CATEGORY_META[issue.category].label,
        issue.severity,
        issue.status,
        issue.location.area,
        issue.location.ward,
        issue.location.lat,
        issue.location.lng,
        priorityScore(issue),
        issue.reportedAt,
      ]),
    ])
  }

  const stats = [
    {
      label: 'Active signals',
      value: formatNumber(open.length),
      note: 'Plotted on the command layer',
      color: '#38BDF8',
      icon: Radio,
    },
    {
      label: 'Critical',
      value: formatNumber(critical.length),
      note: 'Immediate review required',
      color: '#FB7185',
      icon: ShieldAlert,
    },
    {
      label: 'Hotspot clusters',
      value: formatNumber(clusters.length),
      note: 'Recurring spatial patterns',
      color: '#818CF8',
      icon: Crosshair,
    },
    {
      label: 'Crews deployable',
      value: `${availableTeams.length}/${teams.length}`,
      note: 'Not off shift in this window',
      color: '#34D399',
      icon: Users,
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow={`Operations / ${CITY.code} geospatial`}
        title="Live City Map"
        description="A spatial operating picture of active civic signals, recurring failure zones and field crew bases across Bengaluru Metro."
        meta={<LiveTag label="Map feed simulated" />}
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={<Download className="h-3.5 w-3.5" />}
              onClick={exportSignals}
            >
              Export signals
            </Button>
            <Button
              variant="primary"
              leadingIcon={<RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />}
              loading={refreshing}
              onClick={refresh}
            >
              {refreshing ? 'Syncing' : 'Refresh feed'}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="panel flex items-center gap-3 px-3.5 py-3">
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md border"
                style={{
                  color: stat.color,
                  borderColor: `${stat.color}26`,
                  backgroundColor: `${stat.color}0D`,
                }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="num text-[20px] font-medium leading-none text-slate-100">
                  {stat.value}
                </div>
                <div className="mt-1 truncate text-[8.5px] uppercase tracking-[0.1em] text-slate-500">
                  {stat.label}
                </div>
                <div className="mt-0.5 hidden truncate text-[8px] text-slate-600 sm:block">
                  {stat.note}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-9">
          <PanelHeader
            eyebrow="Geospatial command layer"
            title="Bengaluru metro · active signal field"
            description={`${open.length} open reports · CARTO dark basemap`}
            action={
              <>
                <span className="hidden font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600 sm:inline">
                  Sync {relativeTime(lastSync.toISOString())}
                </span>
                <LiveTag label="Telemetry" />
              </>
            }
          />
          <div className="h-[calc(100vh-340px)] min-h-[500px] xl:min-h-[560px]">
            <CityMap
              issues={issues}
              selectedId={selectedIssueId}
              onSelect={(issue) => setSelectedIssueId(issue.id)}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] bg-white/[0.012] px-4 py-2">
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  ['critical', '#FB7185'],
                  ['high', '#FBBF24'],
                  ['medium', '#38BDF8'],
                  ['low', '#94A3B8'],
                ] as const
              ).map(([severity, color]) => (
                <span key={severity} className="flex items-center gap-1.5 text-[8px] capitalize text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                  {severity}
                </span>
              ))}
              <span className="hidden h-3 w-px bg-white/[0.08] sm:block" />
              <span className="hidden text-[8px] text-slate-600 sm:inline">
                Dashed rings mark recurring clustering zones
              </span>
            </div>
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
              WGS84 · demo positions
            </span>
          </div>
        </Panel>

        <div className="space-y-4 xl:col-span-3">
          <Panel className="flex flex-col">
            <PanelHeader
              eyebrow="Priority queue"
              title="Signals to inspect"
              action={<span className="font-mono text-[8px] text-slate-600">{priorityQueue.length}</span>}
            />
            <div className="max-h-[332px] divide-y divide-white/[0.045] overflow-y-auto">
              {priorityQueue.map((issue) => (
                <button
                  key={issue.id}
                  onClick={() => setSelectedIssueId(issue.id)}
                  className={cn(
                    'group flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-white/[0.025]',
                    selectedIssueId === issue.id && 'bg-civic-cyan/[0.035]',
                  )}
                >
                  <CategoryIcon category={issue.category} size="sm" className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="font-mono text-[7px] uppercase tracking-[0.08em] text-civic-cyan/65">
                        {issue.id}
                      </span>
                      <span className="ml-auto shrink-0 font-mono text-[7px] text-slate-700">
                        {relativeTime(issue.reportedAt)}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] font-medium text-slate-300 group-hover:text-slate-100">
                      {issue.title}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5">
                      <SeverityPill severity={issue.severity} showDot={false} />
                      <span className="truncate text-[8px] text-slate-600">{issue.location.area}</span>
                      <span className="ml-auto num text-[8.5px] text-amber-300/70">
                        {priorityScore(issue)}
                      </span>
                    </span>
                  </span>
                </button>
              ))}
              {priorityQueue.length === 0 && (
                <div className="px-4 py-8 text-center text-[10px] text-slate-600">
                  No open signals in the current window.
                </div>
              )}
            </div>
            <div className="border-t border-white/[0.055] p-3">
              <Link to="/dashboard/reports">
                <Button variant="secondary" size="sm" className="w-full" trailingIcon={<ArrowRight className="h-3 w-3" />}>
                  Open full register
                </Button>
              </Link>
            </div>
          </Panel>

          <Panel>
            <PanelHeader eyebrow="Pattern overlay" title="Cluster risk zones" />
            <div className="divide-y divide-white/[0.045]">
              {clusters.map((cluster) => (
                <Link
                  key={cluster.id}
                  to={`/dashboard/intelligence?area=${encodeURIComponent(cluster.area)}`}
                  className="group block px-3.5 py-2.5 transition hover:bg-white/[0.022]"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[cluster.category].color }}
                    />
                    <span className="min-w-0 flex-1 truncate text-[10px] text-slate-300 group-hover:text-slate-100">
                      {cluster.area} · {CATEGORY_META[cluster.category].shortLabel}
                    </span>
                    <span className="num text-[8.5px] text-slate-500">{cluster.riskScore}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${cluster.riskScore}%`,
                          backgroundColor: CATEGORY_META[cluster.category].color,
                          opacity: 0.65,
                        }}
                      />
                    </div>
                    <span className="font-mono text-[7px] text-slate-600">{cluster.count} linked</span>
                  </div>
                </Link>
              ))}
            </div>
          </Panel>

          <Panel>
            <PanelHeader eyebrow="Field readiness" title="Crew base positions" />
            <div className="space-y-1.5 p-3">
              {availableTeams.slice(0, 5).map((team) => (
                <div
                  key={team.id}
                  className="flex items-center gap-2 rounded-md border border-white/[0.05] bg-white/[0.014] px-2.5 py-1.5"
                >
                  <span
                    className="grid h-5 w-5 place-items-center rounded border text-[6.5px] font-mono"
                    style={{
                      color: team.color,
                      borderColor: `${team.color}30`,
                      backgroundColor: `${team.color}0D`,
                    }}
                  >
                    {team.crewType.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[9px] text-slate-400">{team.name}</span>
                    <span className="mt-0.5 block truncate font-mono text-[7px] text-slate-700">
                      {team.base}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'font-mono text-[7px] uppercase tracking-[0.08em]',
                      team.status === 'Available' ? 'text-civic-green/70' : 'text-civic-amber/70',
                    )}
                  >
                    {team.status === 'Available' ? 'Ready' : 'Busy'}
                  </span>
                </div>
              ))}
              <Link
                to="/dashboard/optimizer"
                className="flex items-center justify-center gap-1.5 pt-1.5 text-[8.5px] text-slate-500 transition hover:text-civic-cyan"
              >
                <Wrench className="h-2.5 w-2.5" /> Optimise dispatch plan
              </Link>
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] pt-3">
        <span className="flex items-center gap-1.5 text-[8px] text-slate-600">
          <MapPin className="h-2.5 w-2.5" />
          {CITY.name} · {CITY.area} · {CITY.population} residents · deterministic demo coordinates
        </span>
        <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
          Maps © OpenStreetMap contributors · © CARTO
        </span>
      </div>

      <IssueDrawer issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
    </div>
  )
}
