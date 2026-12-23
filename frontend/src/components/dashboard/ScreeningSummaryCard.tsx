import type { ScreeningBreakdown } from '../../data/mockDashboardData'

interface ScreeningSummaryCardProps {
  items: ScreeningBreakdown[]
}

export function ScreeningSummaryCard({ items }: ScreeningSummaryCardProps) {
  const totalCount = items.reduce((sum, item) => sum + item.count, 0)

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Screening Summary
          </h2>
          <p className="text-xs text-slate-500">
            Human review pipeline across {totalCount} evaluations
          </p>
        </div>
        <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
          Human-in-the-Loop
        </span>
      </div>

      <div className="mt-5 space-y-4">
        {items.map((item) => (
          <div key={item.status}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="text-slate-500">
                <strong className="font-semibold text-slate-800">
                  {item.count}
                </strong>{' '}
                ({item.percentage}%)
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${item.barColor}`}
                style={{ width: `${item.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900">
        <span className="font-semibold">Scoring Weights:</span> Skills 40% ·
        Experience 25% · Education 15% · Projects 15% · Certifications 5%
      </div>
    </section>
  )
}
