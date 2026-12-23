import type { ReviewStatus } from '../../data/mockDashboardData'

const STATUS_STYLES: Record<
  ReviewStatus,
  { label: string; className: string; dotColor: string }
> = {
  pending_review: {
    label: 'Pending Review',
    className: 'bg-amber-50 text-amber-700 ring-amber-200',
    dotColor: 'bg-amber-500',
  },
  reviewed: {
    label: 'Reviewed',
    className: 'bg-blue-50 text-blue-700 ring-blue-200',
    dotColor: 'bg-blue-500',
  },
  shortlisted: {
    label: 'Approved',
    className: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    dotColor: 'bg-emerald-500',
  },
  rejected: {
    label: 'Rejected',
    className: 'bg-slate-100 text-slate-600 ring-slate-200',
    dotColor: 'bg-slate-400',
  },
}

interface StatusBadgeProps {
  status: ReviewStatus
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_STYLES[status]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${config.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dotColor}`} />
      {config.label}
    </span>
  )
}
