import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { RecentCandidate } from '../../data/mockDashboardData'
import { StatusBadge } from '../common/StatusBadge'

export type RecentCandidateRow = RecentCandidate & {
  hasScreening?: boolean
}

interface RecentCandidatesTableProps {
  candidates: RecentCandidateRow[]
}

export function RecentCandidatesTable({ candidates }: RecentCandidatesTableProps) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Recent Candidates
          </h2>
          <p className="text-xs text-slate-500">
            Latest parsed profiles awaiting or undergoing recruiter review
          </p>
        </div>
        <Link
          to="/candidates"
          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 transition hover:text-blue-700"
        >
          View all
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th className="px-6 py-3">Candidate</th>
              <th className="px-6 py-3">Target Role</th>
              <th className="px-6 py-3">Top Skills</th>
              <th className="px-6 py-3">Match Score</th>
              <th className="px-6 py-3">Review Status</th>
              <th className="px-6 py-3 text-right">Submitted</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {candidates.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-8 text-center text-xs text-slate-500"
                >
                  No candidates in the database yet. Upload a resume to get
                  started.
                </td>
              </tr>
            ) : (
              candidates.map((candidate) => (
                <tr
                  key={candidate.id}
                  className="transition hover:bg-slate-50/80"
                >
                  <td className="whitespace-nowrap px-6 py-4 font-medium text-slate-900">
                    {candidate.fullName}
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {candidate.roleApplied}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5">
                      {candidate.topSkills.length > 0 ? (
                        candidate.topSkills.map((skill) => (
                          <span
                            key={skill}
                            className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                          >
                            {skill}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    {candidate.hasScreening === false ||
                    candidate.matchScore < 0 ? (
                      <span className="text-xs text-slate-400">Not scored</span>
                    ) : (
                      <span className="font-semibold text-blue-700">
                        {candidate.matchScore.toFixed(1)}%
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    {candidate.hasScreening === false ||
                    candidate.matchScore < 0 ? (
                      <span className="text-xs text-slate-400">Unscreened</span>
                    ) : (
                      <StatusBadge status={candidate.reviewStatus} />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right text-xs text-slate-500">
                    {candidate.submittedAt}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}
