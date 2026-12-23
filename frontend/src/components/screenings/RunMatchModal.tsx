import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  X,
} from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import type { JobDescription } from '../../services/jobsApi'
import type { CandidateRecord } from '../../services/resumesApi'
import {
  getMatchTierInfo,
  type ScreeningMatchResponse,
  type ScreeningResult,
} from '../../services/screeningsApi'

interface RunMatchModalProps {
  jobs: JobDescription[]
  candidates: CandidateRecord[]
  existingScreenings: ScreeningResult[]
  isSubmitting: boolean
  apiError: string | null
  onClose: () => void
  onSubmit: (
    candidateId: number,
    jobId: number,
    rerun: boolean,
  ) => Promise<ScreeningMatchResponse | null>
}

export function RunMatchModal({
  jobs,
  candidates,
  existingScreenings,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: RunMatchModalProps) {
  const [selectedJobId, setSelectedJobId] = useState<string>(
    jobs[0] ? String(jobs[0].id) : '',
  )
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    candidates[0] ? String(candidates[0].id) : '',
  )
  const [confirmRerun, setConfirmRerun] = useState(false)
  const [matchResult, setMatchResult] = useState<ScreeningMatchResponse | null>(
    null,
  )

  const existingMatch = useMemo(() => {
    const cid = Number(selectedCandidateId)
    const jid = Number(selectedJobId)
    if (!cid || !jid) return null
    return (
      existingScreenings.find(
        (s) => s.candidate_id === cid && s.job_description_id === jid,
      ) ?? null
    )
  }, [existingScreenings, selectedCandidateId, selectedJobId])

  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === Number(selectedCandidateId)) ?? null,
    [candidates, selectedCandidateId],
  )
  const selectedJob = useMemo(
    () => jobs.find((j) => j.id === Number(selectedJobId)) ?? null,
    [jobs, selectedJobId],
  )

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!selectedJobId || !selectedCandidateId) return
    if (existingMatch && !confirmRerun) return

    const res = await onSubmit(
      Number(selectedCandidateId),
      Number(selectedJobId),
      Boolean(existingMatch),
    )
    if (res) {
      setMatchResult(res)
    }
  }

  const tierInfo = matchResult
    ? getMatchTierInfo(matchResult.screening.total_score)
    : null

  const categories = matchResult
    ? [
        {
          label: 'Technical Skills',
          weight: '40%',
          score: matchResult.screening.technical_skills_score,
        },
        {
          label: 'Relevant Experience',
          weight: '25%',
          score: matchResult.screening.relevant_experience_score,
        },
        {
          label: 'Education',
          weight: '15%',
          score: matchResult.screening.education_score,
        },
        {
          label: 'Projects',
          weight: '15%',
          score: matchResult.screening.projects_score,
        },
        {
          label: 'Certifications',
          weight: '5%',
          score: matchResult.screening.certifications_score,
        },
      ]
    : []

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-blue-600" />
            {matchResult
              ? matchResult.is_rerun
                ? 'AI Match Rerun Result'
                : 'AI Match Evaluation Result'
              : 'Run AI Candidate–Job Match'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {matchResult && tierInfo ? (
          <div className="space-y-5 p-6">
            {/* Summary header */}
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-bold text-slate-900">
                  {selectedCandidate?.full_name ??
                    `Candidate #${matchResult.screening.candidate_id}`}
                </p>
                <p className="text-xs text-slate-500">
                  {selectedJob?.title ?? 'Selected Position'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tierInfo.badgeClassName}`}
                  >
                    {tierInfo.label} ({tierInfo.rangeLabel})
                  </span>
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                    Pending Human Review
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50 px-5 py-2.5 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600">
                  Total Score
                </p>
                <p className="text-2xl font-bold text-blue-700">
                  {matchResult.screening.total_score.toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Category breakdown */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Category Breakdown
              </h4>
              <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {categories.map((cat) => (
                  <div
                    key={cat.label}
                    className="rounded-lg border border-slate-200 bg-white p-3"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-600">
                        {cat.label}
                      </span>
                      <span className="text-slate-400">{cat.weight}</span>
                    </div>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {cat.score.toFixed(0)}%
                    </p>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{
                          width: `${Math.min(100, Math.max(0, cat.score))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Explanation */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                AI Evidence-Based Explanation
              </h4>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {matchResult.screening.explanation}
              </p>
            </div>

            {/* Strengths & Skill Gaps */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Strengths
                </h4>
                {matchResult.strengths.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {matchResult.strengths.map((item, idx) => (
                      <li key={`${idx}-${item}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1.5 text-xs text-slate-500">
                    No specific strengths listed.
                  </p>
                )}
              </div>

              <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-4">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Skill Gaps
                </h4>
                {matchResult.skill_gaps.length > 0 ? (
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {matchResult.skill_gaps.map((item, idx) => (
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

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <p className="text-xs text-slate-500">
                Match ranges: Strong (75–100%) · Moderate (50–74%) · Low (0–49%)
              </p>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="space-y-4 p-6"
          >
            {apiError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                {apiError}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Job Description
              </label>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value)
                  setConfirmRerun(false)
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {jobs.map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Candidate
              </label>
              <select
                value={selectedCandidateId}
                onChange={(e) => {
                  setSelectedCandidateId(e.target.value)
                  setConfirmRerun(false)
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {candidates.map((cand) => (
                  <option key={cand.id} value={cand.id}>
                    {cand.full_name}
                  </option>
                ))}
              </select>
            </div>

            {existingMatch && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <div className="space-y-2">
                    <p className="font-semibold">
                      Existing Screening Found (
                      {existingMatch.total_score.toFixed(1)}%)
                    </p>
                    <p>
                      A screening record already exists for this candidate and
                      job. Duplicate screening records are prevented. Check below
                      to rerun and update the existing evaluation.
                    </p>
                    <label className="flex cursor-pointer items-center gap-2 font-medium text-amber-950">
                      <input
                        type="checkbox"
                        checked={confirmRerun}
                        onChange={(e) => setConfirmRerun(e.target.checked)}
                        className="h-4 w-4 rounded border-amber-400 text-blue-600 focus:ring-blue-500"
                      />
                      Rerun AI match and replace existing screening result
                    </label>
                  </div>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  !selectedJobId ||
                  !selectedCandidateId ||
                  Boolean(existingMatch && !confirmRerun)
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting
                  ? 'Evaluating...'
                  : existingMatch
                    ? 'Rerun AI Match'
                    : 'Run Match'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
