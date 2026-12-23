import { FileUp, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { RankingOverviewCard } from '../components/dashboard/RankingOverviewCard'
import { RecentCandidatesTable } from '../components/dashboard/RecentCandidatesTable'
import { ScreeningSummaryCard } from '../components/dashboard/ScreeningSummaryCard'
import { StatCard } from '../components/dashboard/StatCard'
import type {
  DashboardStat,
  RankedCandidatePreview,
  RecentCandidate,
  ReviewStatus,
  ScreeningBreakdown,
} from '../data/mockDashboardData'
import {
  fetchDashboardSummary,
  type DashboardSummaryResponse,
} from '../services/dashboardApi'

const STATUS_BAR_COLORS: Record<ReviewStatus, string> = {
  pending_review: 'bg-amber-500',
  reviewed: 'bg-blue-500',
  shortlisted: 'bg-emerald-500',
  rejected: 'bg-slate-400',
}

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  async function loadDashboard() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const data = await fetchDashboardSummary()
      setSummary(data)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to load dashboard summary.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadDashboard()
  }, [])

  const stats: DashboardStat[] = useMemo(() => {
    const activeJobs = summary?.active_jobs_count ?? 0
    const totalCandidates = summary?.total_candidates_count ?? 0
    const pendingReviews = summary?.pending_reviews_count ?? 0
    const totalScreenings = summary?.total_screenings_count ?? 0
    const avgScore = summary?.average_match_score

    return [
      {
        id: 'active-jobs',
        label: 'Active Job Openings',
        value: String(activeJobs),
        change:
          activeJobs === 0
            ? 'Create your first job opening'
            : 'Active roles',
        trend: activeJobs > 0 ? 'up' : 'neutral',
        iconKey: 'jobs',
      },
      {
        id: 'total-candidates',
        label: 'Total Candidates',
        value: String(totalCandidates),
        change:
          totalCandidates === 0
            ? 'Upload resumes to add candidates'
            : 'Saved candidate profiles',
        trend: totalCandidates > 0 ? 'up' : 'neutral',
        iconKey: 'candidates',
      },
      {
        id: 'pending-reviews',
        label: 'Pending Human Reviews',
        value: String(pendingReviews),
        change:
          totalScreenings === 0
            ? 'No screenings run yet'
            : `Of ${totalScreenings} total screenings`,
        trend: 'neutral',
        iconKey: 'screenings',
      },
      {
        id: 'avg-score',
        label: 'Average Match Score',
        value: avgScore !== null && avgScore !== undefined ? `${avgScore.toFixed(1)}%` : '0.0%',
        change:
          totalScreenings === 0
            ? 'Run AI match to compute scores'
            : 'Weighted across all screenings',
        trend: avgScore !== null && avgScore !== undefined && avgScore > 0 ? 'up' : 'neutral',
        iconKey: 'score',
      },
    ]
  }, [summary])

  const screeningBreakdown: ScreeningBreakdown[] = useMemo(() => {
    if (!summary) {
      return [
        { status: 'pending_review', label: 'Pending Review', count: 0, percentage: 0, barColor: STATUS_BAR_COLORS.pending_review },
        { status: 'reviewed', label: 'Reviewed', count: 0, percentage: 0, barColor: STATUS_BAR_COLORS.reviewed },
        { status: 'shortlisted', label: 'Approved', count: 0, percentage: 0, barColor: STATUS_BAR_COLORS.shortlisted },
        { status: 'rejected', label: 'Rejected', count: 0, percentage: 0, barColor: STATUS_BAR_COLORS.rejected },
      ]
    }
    return summary.screening_summary.map((item) => ({
      status: item.status,
      label: item.label,
      count: item.count,
      percentage: item.percentage,
      barColor: STATUS_BAR_COLORS[item.status],
    }))
  }, [summary])

  const rankingOverview: RankedCandidatePreview[] = useMemo(() => {
    if (!summary) return []
    return summary.ranking_overview.map((item) => ({
      rank: item.rank,
      candidateName: item.candidate_name,
      jobTitle: item.job_title,
      totalScore: item.total_score,
      technicalScore: item.technical_skills_score,
      experienceScore: item.relevant_experience_score,
      reviewStatus: item.human_review_status,
    }))
  }, [summary])

  const recentCandidates: RecentCandidate[] = useMemo(() => {
    if (!summary) return []
    return summary.recent_candidates.map((cand) => ({
      id: cand.id,
      fullName: cand.full_name,
      roleApplied: cand.latest_job_title ?? 'Not screened yet',
      topSkills: cand.top_skills,
      matchScore: cand.latest_match_score ?? -1,
      reviewStatus: cand.latest_review_status ?? 'pending_review',
      submittedAt: formatRelativeDate(cand.created_at),
      hasScreening: cand.latest_match_score !== null,
    }))
  }, [summary])

  return (
    <div className="space-y-6">
      {/* Page header & quick actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Live overview of open roles, candidate pipeline, and AI screening
            scores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadDashboard()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <Link
            to="/jobs"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <Plus className="h-4 w-4 text-slate-500" />
            New Job
          </Link>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <FileUp className="h-4 w-4" />
            Upload Resume
          </Link>
        </div>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Statistic cards */}
      {isLoading && !summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <StatCard key={stat.id} stat={stat} />
          ))}
        </div>
      )}

      {/* Screening summary + Ranking overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ScreeningSummaryCard items={screeningBreakdown} />
        <RankingOverviewCard rankings={rankingOverview} />
      </div>

      {/* Recent candidates table */}
      <RecentCandidatesTable candidates={recentCandidates} />
    </div>
  )
}
