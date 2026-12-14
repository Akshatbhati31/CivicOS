import { Activity, ArrowUpRight, Radio } from 'lucide-react'

const NODES = [
  { id: 'water', x: 176, y: 178, label: 'WATER GRID', color: '#818CF8', radius: 5 },
  { id: 'road', x: 446, y: 146, label: 'ROAD NET', color: '#38BDF8', radius: 5.5 },
  { id: 'sanitation', x: 494, y: 348, label: 'SANITATION', color: '#34D399', radius: 4.5 },
  { id: 'power', x: 364, y: 444, label: 'POWER GRID', color: '#FBBF24', radius: 5 },
  { id: 'sensor', x: 198, y: 398, label: 'SENSOR MESH', color: '#38BDF8', radius: 4.5 },
  { id: 'crew', x: 112, y: 288, label: 'CREW UPLINK', color: '#A78BFA', radius: 4 },
] as const

const LINKS = [
  { id: 'link-a', d: 'M310 270 C268 234 226 210 176 178' },
  { id: 'link-b', d: 'M310 270 C354 224 398 184 446 146' },
  { id: 'link-c', d: 'M310 270 C368 296 432 320 494 348' },
  { id: 'link-d', d: 'M310 270 C330 330 348 390 364 444' },
  { id: 'link-e', d: 'M310 270 C272 326 234 362 198 398' },
  { id: 'link-f', d: 'M310 270 C252 280 180 282 112 288' },
]

export function CitySignalVisual() {
  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/[0.095] bg-[#08111b]/80 shadow-[0_50px_130px_-40px_rgba(0,0,0,0.95)] backdrop-blur-xl">
      <div className="flex h-10 items-center justify-between border-b border-white/[0.07] px-3.5">
        <div className="flex items-center gap-2">
          <span className="flex gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-civic-cyan/80 shadow-[0_0_7px_rgba(56,189,248,0.8)]" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
          </span>
          <span className="ml-1 font-mono text-[11px] uppercase tracking-[0.1em] text-slate-400">
            Urban digital twin <span className="text-slate-600">/</span> BLR-01
          </span>
        </div>
        <span className="flex items-center gap-1.5 rounded border border-civic-green/25 bg-civic-green/[0.08] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.07em] text-civic-green">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-green/70" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-green" />
          </span>
          Simulation live
        </span>
      </div>

      <div className="dot-grid relative aspect-[1.03/1] w-full overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(56,189,248,0.085), transparent 35%), radial-gradient(circle at 82% 18%, rgba(129,140,248,0.07), transparent 28%), radial-gradient(circle at 20% 86%, rgba(56,189,248,0.04), transparent 26%)',
          }}
        />
        <div className="absolute left-3.5 top-3 font-mono text-[11px] uppercase leading-[1.6] tracking-[0.08em] text-slate-400">
          <div>12°58′N / 77°37′E</div>
          <div>GRID SECTOR · 04</div>
        </div>
        <div className="absolute right-3.5 top-3 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-slate-300">
          <Radio className="h-3 w-3 text-civic-cyan" />
          Uplink 99.98%
        </div>

        <svg
          viewBox="0 0 620 600"
          className="absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="coreGlow" cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#38BDF8" stopOpacity=".28" />
              <stop offset=".45" stopColor="#38BDF8" stopOpacity=".08" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="cityHaze" cx=".5" cy=".5" r=".5">
              <stop offset="0" stopColor="#38BDF8" stopOpacity=".12" />
              <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="linkGradient" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#38BDF8" stopOpacity=".55" />
              <stop offset="1" stopColor="#818CF8" stopOpacity=".1" />
            </linearGradient>
            <filter id="softGlow">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          <ellipse cx="310" cy="280" rx="260" ry="245" fill="url(#cityHaze)" />

          {/* Faint district boundaries */}
          <g fill="none" stroke="#94A3B8" strokeOpacity=".075" strokeWidth=".8">
            <path d="M110 172 206 114l115 28 23 74-82 59-112-31-40-72Z" />
            <path d="M348 140 493 118l74 102-56 94-112-19-51-155Z" />
            <path d="M173 291 290 259l92 47-20 111-124 39-65-93v-72Z" />
            <path d="M383 323 493 294l73 90-68 98-111-38-4-121Z" />
            <path d="M80 306 164 280l24 99-84 67-24-140Z" />
            <path d="M246 465 359 445l84 85-130 50-67-115Z" />
          </g>

          {/* Arterial traces */}
          <g fill="none" strokeLinecap="round">
            <path
              d="M44 472 C148 430 190 362 246 306 S370 190 570 122"
              stroke="#38BDF8"
              strokeOpacity=".13"
              strokeWidth="1"
            />
            <path
              d="M86 122 C174 162 226 208 272 268 S410 402 566 474"
              stroke="#818CF8"
              strokeOpacity=".12"
              strokeWidth="1"
            />
            <path
              d="M140 546 C216 458 258 382 302 318 S430 190 500 82"
              stroke="#94A3B8"
              strokeOpacity=".07"
              strokeWidth="5"
            />
            <path
              d="M62 332 C168 330 236 320 310 292 S450 250 574 270"
              stroke="#38BDF8"
              strokeOpacity=".09"
              strokeWidth=".8"
            />
          </g>

          {/* Concentric command rings */}
          <g fill="none" stroke="#38BDF8" strokeOpacity=".09">
            <ellipse cx="310" cy="280" rx="222" ry="172" strokeDasharray="1 7" />
            <ellipse cx="310" cy="280" rx="154" ry="119" strokeOpacity=".11" />
            <ellipse cx="310" cy="280" rx="88" ry="68" strokeDasharray="2 5" />
          </g>
          <g
            className="animate-slow-spin"
            style={{ transformOrigin: '310px 280px' }}
            fill="none"
            stroke="#38BDF8"
            strokeOpacity=".18"
          >
            <ellipse cx="310" cy="280" rx="262" ry="206" strokeDasharray="42 186" />
          </g>

          {/* Data links */}
          {LINKS.map((link, index) => (
            <g key={link.id}>
              <path
                id={link.id}
                d={link.d}
                fill="none"
                stroke="url(#linkGradient)"
                strokeWidth={index % 2 === 0 ? 1.1 : 0.8}
              />
              <path
                d={link.d}
                fill="none"
                stroke="#38BDF8"
                strokeOpacity=".3"
                strokeWidth="2.4"
                strokeDasharray="3 22"
                className="animate-dash-flow"
                style={{ animationDelay: `${index * -0.7}s` }}
              />
              <circle r="1.5" fill="#BAE6FD" opacity=".9">
                <animateMotion
                  dur={`${4.4 + index * 0.7}s`}
                  repeatCount="indefinite"
                  begin={`${index * 0.57}s`}
                >
                  <mpath href={`#${link.id}`} />
                </animateMotion>
              </circle>
            </g>
          ))}

          {/* Infrastructure nodes */}
          {NODES.map((node, index) => (
            <g key={node.id}>
              <circle
                cx={node.x}
                cy={node.y}
                r={node.radius}
                fill={node.color}
                filter="url(#softGlow)"
              />
              <circle
                cx={node.x}
                cy={node.y}
                r={node.radius + 4}
                fill="none"
                stroke={node.color}
                strokeOpacity=".35"
              />
              <circle cx={node.x} cy={node.y} r="8" fill="none" stroke={node.color} strokeOpacity=".25">
                <animate
                  attributeName="r"
                  values="7;19;7"
                  dur={`${3 + index * 0.4}s`}
                  repeatCount="indefinite"
                />
                <animate
                  attributeName="opacity"
                  values=".45;0;.45"
                  dur={`${3 + index * 0.4}s`}
                  repeatCount="indefinite"
                />
              </circle>
              <text
                x={node.x + 12}
                y={node.y - 9}
                fill="#94A3B8"
                fontFamily="JetBrains Mono, monospace"
                fontSize="10"
                letterSpacing="1.2"
              >
                {node.label}
              </text>
            </g>
          ))}

          {/* Core */}
          <circle cx="310" cy="280" r="118" fill="url(#coreGlow)" />
          <g filter="url(#softGlow)">
            <circle cx="310" cy="280" r="24" fill="#08111b" stroke="#38BDF8" strokeOpacity=".28" />
            <circle cx="310" cy="280" r="15" fill="#0C1A26" stroke="#38BDF8" strokeWidth="1" />
            <circle cx="310" cy="280" r="4.5" fill="#7DD3FC" />
          </g>
          <path
            d="M310 247 338 263v34l-28 16-28-16v-34l28-16Z"
            fill="none"
            stroke="#38BDF8"
            strokeOpacity=".22"
            strokeWidth=".8"
          />
          <circle cx="310" cy="280" r="45" fill="none" stroke="#38BDF8" strokeOpacity=".16">
            <animate attributeName="r" values="36;66;36" dur="5s" repeatCount="indefinite" />
            <animate attributeName="opacity" values=".22;0;.22" dur="5s" repeatCount="indefinite" />
          </circle>
          <text
            x="310"
            y="324"
            textAnchor="middle"
            fill="#CBD5E1"
            fontFamily="JetBrains Mono, monospace"
            fontSize="11"
            letterSpacing="2.2"
          >
            CIVIC CORE
          </text>

          {/* Coordinate ticks */}
          <g stroke="#94A3B8" strokeOpacity=".15">
            <path d="M310 30v13M310 557v13M56 280h13M551 280h13" />
            <path d="M310 36l-3 5h6l-3-5ZM310 551l-3-5h6l-3 5Z" fill="#94A3B8" stroke="none" />
          </g>
        </svg>

        <div className="absolute bottom-[22%] left-4 w-[248px] rounded-xl border border-white/[0.12] bg-[#0A1420]/94 p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.55)] backdrop-blur-xl sm:left-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.09em] text-civic-cyan">
              Recurring cluster
            </span>
            <span className="flex items-center gap-1 font-mono text-[11px] text-civic-rose">
              <ArrowUpRight className="h-3 w-3" />
              18%
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2.5">
            <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-md border border-civic-cyan/25 bg-civic-cyan/[0.09]">
              <span className="h-2 w-2 rounded-full bg-civic-cyan shadow-[0_0_9px_rgba(34,211,238,0.85)]" />
              <span className="absolute inset-0 animate-ping rounded-md border border-civic-cyan/25" />
            </span>
            <div>
              <div className="text-[13px] font-medium text-white">Sector 12 · Road grid</div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                7 linked · 480m radius
              </div>
            </div>
          </div>
          <div className="mt-2.5 flex h-4 items-end gap-[3px]">
            {[22, 31, 28, 45, 38, 56, 44, 66, 58, 74, 67, 89, 81, 96].map((height, index) => (
              <span
                key={index}
                className="flex-1 rounded-t-[1px]"
                style={{
                  height: `${height}%`,
                  background: index > 9 ? '#FB7185' : '#22D3EE',
                  opacity: 0.34 + index * 0.045,
                }}
              />
            ))}
          </div>
        </div>

        <div className="absolute bottom-[9%] right-4 rounded-xl border border-white/[0.1] bg-[#09121c]/90 px-3.5 py-2 backdrop-blur-xl sm:right-5">
          <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.07em] text-slate-400">
            <Activity className="h-3 w-3 text-civic-green" />
            Model confidence
          </div>
          <div className="mt-1 flex items-baseline gap-1">
            <span className="num text-[22px] font-bold text-white">94.2</span>
            <span className="font-mono text-[11px] text-slate-400">%</span>
          </div>
        </div>

        <div className="absolute right-4 top-[23%] flex items-center gap-2 sm:right-5">
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-civic-rose/50" />
          <span className="rounded-md border border-civic-rose/25 bg-[#0b1420]/85 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.07em] text-civic-rose backdrop-blur">
            Water loss · +18%
          </span>
        </div>
      </div>

      <div className="flex h-10 items-center justify-between border-t border-white/[0.07] px-4">
        <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.07em] text-slate-400">
          <span className="text-civic-cyan">VISION · ONLINE</span>
          <span>GEO · SYNCED</span>
          <span className="hidden sm:inline">OPTIMIZER · READY</span>
        </div>
        <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-500">
          8 nodes / 6 signals
        </span>
      </div>
    </div>
  )
}
