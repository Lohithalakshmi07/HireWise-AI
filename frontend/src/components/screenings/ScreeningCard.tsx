import {
  AlertCircle,
  Briefcase,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ThumbsDown,
  ThumbsUp,
  User,
} from 'lucide-react'
import type { ReviewStatus } from '../../data/mockDashboardData'
import {
  getMatchTierInfo,
  type ScreeningResult,
} from '../../services/screeningsApi'
import { StatusBadge } from '../common/StatusBadge'

interface ParsedExplanation {
  summary: string
  strengths: string[]
  skillGaps: string[]
}

function parseExplanationSections(explanation: string): ParsedExplanation {
  const summaryLines: string[] = []
  let strengths: string[] = []
  let skillGaps: string[] = []

  for (const line of explanation.split('\n')) {
    const trimmed = line.trim()
    if (trimmed.startsWith('Strengths:')) {
      const raw = trimmed.slice('Strengths:'.length).trim()
      strengths = raw
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (trimmed.startsWith('Skill Gaps:')) {
      const raw = trimmed.slice('Skill Gaps:'.length).trim()
      skillGaps = raw
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean)
    } else if (trimmed) {
      summaryLines.push(trimmed)
    }
  }

  return {
    summary: summaryLines.join(' '),
    strengths,
    skillGaps,
  }
}

interface ScreeningCardProps {
  screening: ScreeningResult
  candidateName: string
  jobTitle: string
  isUpdatingReview: boolean
  isRerunning?: boolean
  onUpdateReview: (screeningId: number, status: ReviewStatus) => void
  onRerunMatch?: (candidateId: number, jobId: number) => void
}

export function ScreeningCard({
  screening,
  candidateName,
  jobTitle,
  isUpdatingReview,
  isRerunning = false,
  onUpdateReview,
  onRerunMatch,
}: ScreeningCardProps) {
  const { summary, strengths, skillGaps } = parseExplanationSections(
    screening.explanation,
  )
  const matchTier = getMatchTierInfo(screening.total_score)

  const categories = [
    {
      label: 'Technical Skills',
      weight: '40%',
      score: screening.technical_skills_score,
    },
    {
      label: 'Relevant Experience',
      weight: '25%',
      score: screening.relevant_experience_score,
    },
    {
      label: 'Education',
      weight: '15%',
      score: screening.education_score,
    },
    {
      label: 'Projects',
      weight: '15%',
      score: screening.projects_score,
    },
    {
      label: 'Certifications',
      weight: '5%',
      score: screening.certifications_score,
    },
  ]

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      {/* Top header */}
      <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-base font-bold text-slate-900">
              <User className="h-4 w-4 text-blue-600" />
              {candidateName}
            </span>
            <StatusBadge status={screening.human_review_status} />
            <span
              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${matchTier.badgeClassName}`}
              title={`Match range: ${matchTier.rangeLabel}`}
            >
              {matchTier.label} ({matchTier.rangeLabel})
            </span>
          </div>
          <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Briefcase className="h-3.5 w-3.5 text-slate-400" />
            {jobTitle}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onRerunMatch && (
            <button
              type="button"
              disabled={isRerunning || isUpdatingReview}
              onClick={() =>
                onRerunMatch(
                  screening.candidate_id,
                  screening.job_description_id,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRerunning ? 'animate-spin' : ''}`}
              />
              {isRerunning ? 'Rerunning...' : 'Rerun Match'}
            </button>
          )}
          <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-2 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
              Total Score
            </p>
            <p className="text-2xl font-bold text-blue-700">
              {screening.total_score.toFixed(1)}%
            </p>
          </div>
        </div>
      </div>

      {/* 5 Category Scores */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {categories.map((cat) => (
          <div
            key={cat.label}
            className="rounded-lg border border-slate-100 bg-slate-50/70 p-3"
          >
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{cat.label}</span>
              <span className="text-[11px] text-slate-400">{cat.weight}</span>
            </div>
            <p className="mt-1 text-base font-bold text-slate-900">
              {cat.score.toFixed(0)}%
            </p>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${Math.min(100, Math.max(0, cat.score))}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* AI Explanation */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          AI Evidence-Based Explanation
        </p>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
          {summary || screening.explanation}
        </p>
      </div>

      {/* Strengths & Skill Gaps */}
      {(strengths.length > 0 || skillGaps.length > 0) && (
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-lg border border-emerald-100 bg-emerald-50/50 p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Strengths
            </h4>
            {strengths.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {strengths.map((item, idx) => (
                  <li key={`${idx}-${item}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                No specific strengths listed.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-amber-100 bg-amber-50/50 p-4">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700">
              <AlertCircle className="h-3.5 w-3.5" />
              Skill Gaps
            </h4>
            {skillGaps.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {skillGaps.map((item, idx) => (
                  <li key={`${idx}-${item}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500">
                No skill gaps identified.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Human Review Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <p className="text-xs text-slate-500">
          Human Review Decision (AI never makes final hiring decisions):
        </p>

        <div className="flex flex-wrap items-center gap-2">
          {isUpdatingReview && (
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
          )}

          <button
            type="button"
            disabled={
              isUpdatingReview ||
              screening.human_review_status === 'pending_review'
            }
            onClick={() => onUpdateReview(screening.id, 'pending_review')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed ${
              screening.human_review_status === 'pending_review'
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Pending
          </button>

          <button
            type="button"
            disabled={
              isUpdatingReview ||
              screening.human_review_status === 'shortlisted'
            }
            onClick={() => onUpdateReview(screening.id, 'shortlisted')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed ${
              screening.human_review_status === 'shortlisted'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-50 disabled:opacity-50'
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
            Approved
          </button>

          <button
            type="button"
            disabled={
              isUpdatingReview || screening.human_review_status === 'rejected'
            }
            onClick={() => onUpdateReview(screening.id, 'rejected')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed ${
              screening.human_review_status === 'rejected'
                ? 'border-rose-300 bg-rose-50 text-rose-800'
                : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-50'
            }`}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
            Rejected
          </button>
        </div>
      </div>
    </article>
  )
}
