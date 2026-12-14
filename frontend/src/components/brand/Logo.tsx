import { cn } from '@/lib/utils'

export function UrbantiqMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={cn('h-8 w-8', className)}
    >
      <rect width="36" height="36" rx="9" fill="#141413" />
      <path
        d="M10.5 11.5V19.5C10.5 23.6421 13.8579 27 18 27C22.1421 27 25.5 23.6421 25.5 19.5V11.5"
        stroke="#F6F5F0"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="18" cy="14" r="2.75" fill="#14B8A6" />
    </svg>
  )
}

export const CivicMark = UrbantiqMark

export function Logo({
  size = 'md',
  showTagline = false,
  className,
}: {
  size?: 'sm' | 'md' | 'lg'
  showTagline?: boolean
  className?: string
}) {
  const markSize =
    size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-9 w-9' : 'h-8 w-8'
  const titleSize =
    size === 'sm'
      ? 'text-[14px]'
      : size === 'lg'
        ? 'text-[18px]'
        : 'text-[15px]'

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <UrbantiqMark className={markSize} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            'font-display font-bold tracking-[0.06em] text-[#141413]',
            titleSize,
          )}
        >
          URBANTIQ
        </span>
        {showTagline && (
          <span className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#78716C]">
            Urban Intelligence
          </span>
        )}
      </span>
    </span>
  )
}
