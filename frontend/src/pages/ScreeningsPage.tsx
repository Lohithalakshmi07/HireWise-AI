import {
  CheckCircle2,
  ClipboardCheck,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { RunMatchModal } from '../components/screenings/RunMatchModal'
import { ScreeningCard } from '../components/screenings/ScreeningCard'
import type { ReviewStatus } from '../data/mockDashboardData'
import { fetchCandidates } from '../services/candidatesApi'
import { fetchJobs, type JobDescription } from '../services/jobsApi'
import type { CandidateRecord } from '../services/resumesApi'
import {
  fetchScreenings,
  runAiMatch,
  updateScreeningReview,
  type ScreeningMatchResponse,
  type ScreeningResult,
} from '../services/screeningsApi'

export function ScreeningsPage() {
  const [screenings, setScreenings] = useState<ScreeningResult[]>([])
  const [jobs, setJobs] = useState<JobDescription[]>([])
  const [candidates, setCandidates] = useState<CandidateRecord[]>([])

  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [updatingScreeningId, setUpdatingScreeningId] = useState<number | null>(
    null,
  )
  const [rerunningKey, setRerunningKey] = useState<string | null>(null)

  const [jobFilter, setJobFilter] = useState('all')
  const [candidateFilter, setCandidateFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewStatus>('all')

  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false)
  const [isMatching, setIsMatching] = useState(false)
  const [matchError, setMatchError] = useState<string | null>(null)
  const [reviewNotice, setReviewNotice] = useState<string | null>(null)

  async function loadAllData() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const [screeningList, jobList, candidateList] = await Promise.all([
        fetchScreenings(),
        fetchJobs(),
        fetchCandidates(),
      ])
      setScreenings(screeningList)
      setJobs(jobList)
      setCandidates(candidateList)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to load screening results.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadAllData()
  }, [])

  const jobNameMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const job of jobs) {
      map.set(job.id, job.title)
    }
    return map
  }, [jobs])

  const candidateNameMap = useMemo(() => {
    const map = new Map<number, string>()
    for (const cand of candidates) {
      map.set(cand.id, cand.full_name)
    }
    return map
  }, [candidates])

  const filteredScreenings = useMemo(() => {
    return screenings.filter((item) => {
      if (
        jobFilter !== 'all' &&
        item.job_description_id !== Number(jobFilter)
      ) {
        return false
      }
      if (
        candidateFilter !== 'all' &&
        item.candidate_id !== Number(candidateFilter)
      ) {
        return false
      }
      if (
        statusFilter !== 'all' &&
        item.human_review_status !== statusFilter
      ) {
        return false
      }
      return true
    })
  }, [screenings, jobFilter, candidateFilter, statusFilter])

  async function handleUpdateReview(
    screeningId: number,
    newStatus: ReviewStatus,
  ) {
    setUpdatingScreeningId(screeningId)
    setErrorMessage(null)
    setReviewNotice(null)
    try {
      const updated = await updateScreeningReview(screeningId, newStatus)
      setScreenings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item)),
      )

      const candidateName =
        candidateNameMap.get(updated.candidate_id) ?? 'Candidate'
      const statusLabel =
        newStatus === 'shortlisted'
          ? 'Approved'
          : newStatus === 'rejected'
            ? 'Rejected'
            : 'Pending Review'

      setReviewNotice(
        `Decision saved (${statusLabel}) for ${candidateName}.`,
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to update review status.',
      )
    } finally {
      setUpdatingScreeningId(null)
    }
  }

  async function handleRunMatch(
    candidateId: number,
    jobId: number,
    rerun = false,
  ): Promise<ScreeningMatchResponse | null> {
    setIsMatching(true)
    setMatchError(null)
    try {
      const res = await runAiMatch(candidateId, jobId, rerun)
      setScreenings((prev) => {
        const exists = prev.some((item) => item.id === res.screening.id)
        if (exists) {
          return prev.map((item) =>
            item.id === res.screening.id ? res.screening : item,
          )
        }
        return [res.screening, ...prev]
      })
      return res
    } catch (error) {
      setMatchError(
        error instanceof Error ? error.message : 'Failed to run AI match.',
      )
      return null
    } finally {
      setIsMatching(false)
    }
  }

  async function handleRerunCard(candidateId: number, jobId: number) {
    const key = `${candidateId}-${jobId}`
    setRerunningKey(key)
    setErrorMessage(null)
    try {
      const res = await runAiMatch(candidateId, jobId, true)
      setScreenings((prev) =>
        prev.map((item) =>
          item.id === res.screening.id ? res.screening : item,
        ),
      )
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to rerun AI match.',
      )
    } finally {
      setRerunningKey(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Screenings Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review AI-generated candidate–job scores, evidence, strengths, skill
            gaps, and record human hiring review decisions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadAllData()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setMatchError(null)
              setIsMatchModalOpen(true)
            }}
            disabled={jobs.length === 0 || candidates.length === 0}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            Run AI Match
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Filter by Job
          </label>
          <select
            value={jobFilter}
            onChange={(e) => setJobFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">All Jobs ({jobs.length})</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Filter by Candidate
          </label>
          <select
            value={candidateFilter}
            onChange={(e) => setCandidateFilter(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">All Candidates ({candidates.length})</option>
            {candidates.map((cand) => (
              <option key={cand.id} value={cand.id}>
                {cand.full_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
            Review Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | ReviewStatus)
            }
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">All Statuses</option>
            <option value="pending_review">Pending</option>
            <option value="shortlisted">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="reviewed">Reviewed</option>
          </select>
        </div>
      </div>

      {/* Review decision confirmation banner */}
      {reviewNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm text-emerald-800">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{reviewNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setReviewNotice(null)}
            className="rounded-md p-1 opacity-70 hover:opacity-100"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Error banner */}
      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadAllData()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              className="h-56 animate-pulse rounded-xl border border-slate-200 bg-white p-6"
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !errorMessage && screenings.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No screening results yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Run an AI candidate–job match to evaluate a saved candidate against
            an open job description.
          </p>
        </div>
      )}

      {/* No filter matches */}
      {!isLoading &&
        screenings.length > 0 &&
        filteredScreenings.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No screening results match the selected filters.
          </div>
        )}

      {/* Screening cards */}
      {!isLoading && filteredScreenings.length > 0 && (
        <div className="space-y-5">
          {filteredScreenings.map((screening) => (
            <ScreeningCard
              key={screening.id}
              screening={screening}
              candidateName={
                candidateNameMap.get(screening.candidate_id) ?? 'Candidate'
              }
              jobTitle={
                jobNameMap.get(screening.job_description_id) ?? 'Position'
              }
              isUpdatingReview={updatingScreeningId === screening.id}
              isRerunning={
                rerunningKey ===
                `${screening.candidate_id}-${screening.job_description_id}`
              }
              onUpdateReview={(id, status) =>
                void handleUpdateReview(id, status)
              }
              onRerunMatch={(cid, jid) => void handleRerunCard(cid, jid)}
            />
          ))}
        </div>
      )}

      {/* Run AI Match modal */}
      {isMatchModalOpen && (
        <RunMatchModal
          jobs={jobs}
          candidates={candidates}
          existingScreenings={screenings}
          isSubmitting={isMatching}
          apiError={matchError}
          onClose={() => setIsMatchModalOpen(false)}
          onSubmit={handleRunMatch}
        />
      )}
    </div>
  )
}
