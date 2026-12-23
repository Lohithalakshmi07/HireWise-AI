import { Award } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { RankedCandidatePreview } from '../../data/mockDashboardData'
import { StatusBadge } from '../common/StatusBadge'

interface RankingOverviewCardProps {
  rankings: RankedCandidatePreview[]
}

export function RankingOverviewCard({ rankings }: RankingOverviewCardProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Ranking Overview
          </h2>
          <p className="text-xs text-slate-500">
            Top candidates sorted by weighted match score
          </p>
        </div>
        <Link
          to="/screenings"
          className="text-xs font-semibold text-blue-600 transition hover:text-blue-700"
        >
          Compare
        </Link>
      </div>

      <div className="mt-5 space-y-3">
        {rankings.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-xs text-slate-500">
            No screening rankings yet. Run an AI match on the{' '}
            <Link
              to="/screenings"
              className="font-semibold text-blue-600 hover:underline"
            >
              Screenings
            </Link>{' '}
            page to see top-ranked candidates.
          </div>
        ) : (
          rankings.map((item) => (
            <div
              key={`${item.rank}-${item.candidateName}-${item.jobTitle}`}
              className="flex items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 transition hover:border-blue-200 hover:bg-white"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    item.rank === 1
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {item.rank === 1 ? (
                    <Award className="h-4 w-4" />
                  ) : (
                    `#${item.rank}`
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {item.candidateName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {item.jobTitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-3">
                <div className="hidden text-right sm:block">
                  <p className="text-xs text-slate-500">
                    Skills {item.technicalScore}% · Exp {item.experienceScore}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-blue-700">
                    {item.totalScore.toFixed(1)}%
                  </p>
                  <div className="mt-0.5">
                    <StatusBadge status={item.reviewStatus} />
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
