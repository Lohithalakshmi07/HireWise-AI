import { Briefcase, ClipboardCheck, TrendingUp, Users } from 'lucide-react'
import type { DashboardStat } from '../../data/mockDashboardData'

const ICON_MAP = {
  jobs: Briefcase,
  candidates: Users,
  screenings: ClipboardCheck,
  score: TrendingUp,
}

interface StatCardProps {
  stat: DashboardStat
}

export function StatCard({ stat }: StatCardProps) {
  const Icon = ICON_MAP[stat.iconKey]

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">{stat.label}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            {stat.value}
          </p>
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-4 flex items-center gap-1.5 text-xs">
        <span
          className={`font-medium ${
            stat.trend === 'up' ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          {stat.change}
        </span>
      </div>
    </div>
  )
}
