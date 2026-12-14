import {
  Construction,
  Droplets,
  Lightbulb,
  Trash2,
  TriangleAlert,
  Waves,
  type LucideIcon,
} from 'lucide-react'
import { CATEGORY_META } from '@/data/constants'
import type { IssueCategory } from '@/data/types'
import { cn } from '@/lib/utils'

const ICONS: Record<IssueCategory, LucideIcon> = {
  road_damage: Construction,
  waste_management: Trash2,
  water_leakage: Droplets,
  streetlight_failure: Lightbulb,
  drainage: Waves,
  other: TriangleAlert,
}

export function CategoryIcon({
  category,
  size = 'md',
  className,
}: {
  category: IssueCategory
  size?: 'xs' | 'sm' | 'md' | 'lg'
  className?: string
}) {
  const Icon = ICONS[category]
  const meta = CATEGORY_META[category]
  const sizes = {
    xs: { box: 'h-5 w-5 rounded', icon: 'h-2.5 w-2.5' },
    sm: { box: 'h-7 w-7 rounded-md', icon: 'h-3.5 w-3.5' },
    md: { box: 'h-9 w-9 rounded-lg', icon: 'h-4 w-4' },
    lg: { box: 'h-11 w-11 rounded-lg', icon: 'h-5 w-5' },
  }
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center border',
        sizes[size].box,
        className,
      )}
      style={{
        color: meta.color,
        borderColor: `${meta.color}26`,
        backgroundColor: `${meta.color}0E`,
      }}
    >
      <Icon className={sizes[size].icon} strokeWidth={1.7} />
    </span>
  )
}

export function CategoryLabel({ category }: { category: IssueCategory }) {
  const meta = CATEGORY_META[category]
  return (
    <span className="inline-flex items-center gap-2 text-[11px] text-slate-400">
      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
      {meta.label}
    </span>
  )
}
