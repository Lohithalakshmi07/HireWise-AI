import { Eye, FileUp, RefreshCw, Search, Trash2, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CandidateDetailModal } from '../components/candidates/CandidateDetailModal'
import { DeleteCandidateModal } from '../components/candidates/DeleteCandidateModal'
import { StatusBadge } from '../components/common/StatusBadge'
import {
  deleteCandidate,
  fetchAllScreenings,
  fetchCandidateById,
  fetchCandidates,
  type ScreeningSummaryRecord,
} from '../services/candidatesApi'
import type { CandidateRecord } from '../services/resumesApi'

export function CandidatesPage() {
  const [candidates, setCandidates] = useState<CandidateRecord[]>([])
  const [screenings, setScreenings] = useState<ScreeningSummaryRecord[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedSkill, setSelectedSkill] = useState('all')

  const [detailCandidate, setDetailCandidate] =
    useState<CandidateRecord | null>(null)
  const [isDetailOpen, setIsDetailOpen] = useState(false)
  const [isDetailLoading, setIsDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState<string | null>(null)

  const [candidateToDelete, setCandidateToDelete] =
    useState<CandidateRecord | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  async function loadData() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const [candidateList, screeningList] = await Promise.all([
        fetchCandidates(),
        fetchAllScreenings().catch(() => [] as ScreeningSummaryRecord[]),
      ])
      setCandidates(candidateList)
      setScreenings(screeningList)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to load candidates.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  // Map candidate_id -> latest screening result
  const latestScreeningByCandidate = useMemo(() => {
    const map = new Map<number, ScreeningSummaryRecord>()
    for (const item of screenings) {
      if (!map.has(item.candidate_id)) {
        map.set(item.candidate_id, item)
      }
    }
    return map
  }, [screenings])

  // Distinct skills across all candidates for the filter dropdown
  const availableSkills = useMemo(() => {
    const skillSet = new Set<string>()
    for (const candidate of candidates) {
      for (const skill of candidate.skills) {
        if (skill.trim()) {
          skillSet.add(skill.trim())
        }
      }
    }
    return Array.from(skillSet).sort((a, b) => a.localeCompare(b))
  }, [candidates])

  const filteredCandidates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return candidates.filter((candidate) => {
      const matchesSkill =
        selectedSkill === 'all' ||
        candidate.skills.some(
          (s) => s.toLowerCase() === selectedSkill.toLowerCase(),
        )

      if (!matchesSkill) return false
      if (!query) return true

      return (
        candidate.full_name.toLowerCase().includes(query) ||
        (candidate.email?.toLowerCase().includes(query) ?? false) ||
        candidate.skills.some((s) => s.toLowerCase().includes(query))
      )
    })
  }, [candidates, searchQuery, selectedSkill])

  async function handleViewCandidate(candidateId: number) {
    setIsDetailOpen(true)
    setIsDetailLoading(true)
    setDetailError(null)
    setDetailCandidate(null)
    try {
      const fullProfile = await fetchCandidateById(candidateId)
      setDetailCandidate(fullProfile)
    } catch (error) {
      setDetailError(
        error instanceof Error
          ? error.message
          : 'Failed to load candidate details.',
      )
    } finally {
      setIsDetailLoading(false)
    }
  }

  async function handleConfirmDelete() {
    if (!candidateToDelete) return
    setIsDeleting(true)
    setErrorMessage(null)
    try {
      await deleteCandidate(candidateToDelete.id)
      setCandidates((prev) =>
        prev.filter((item) => item.id !== candidateToDelete.id),
      )
      setScreenings((prev) =>
        prev.filter((item) => item.candidate_id !== candidateToDelete.id),
      )
      setCandidateToDelete(null)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to delete candidate.',
      )
      setCandidateToDelete(null)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Candidates
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Browse reviewed candidates, inspect profiles, filter by skills, and
            manage records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <FileUp className="h-4 w-4" />
            Upload Resume
          </Link>
        </div>
      </div>

      {/* Search & Skill Filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by candidate name, email, or skill..."
            className="w-full rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>

        <div className="sm:w-64">
          <select
            value={selectedSkill}
            onChange={(e) => setSelectedSkill(e.target.value)}
            aria-label="Filter by skill"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          >
            <option value="all">All Skills ({availableSkills.length})</option>
            {availableSkills.map((skill) => (
              <option key={skill} value={skill}>
                {skill}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-6">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 animate-pulse rounded-lg bg-slate-100"
            />
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !errorMessage && candidates.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Users className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No candidates saved yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Upload and analyze a resume, then click Save Candidate to add it
            here.
          </p>
          <Link
            to="/upload"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <FileUp className="h-4 w-4" />
            Upload Resume
          </Link>
        </div>
      )}

      {/* No filter matches */}
      {!isLoading &&
        candidates.length > 0 &&
        filteredCandidates.length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No candidates match your current search or skill filter.
          </div>
        )}

      {/* Candidates table */}
      {!isLoading && filteredCandidates.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-6 py-3.5">Candidate</th>
                  <th className="px-6 py-3.5">Skills</th>
                  <th className="px-6 py-3.5">Education</th>
                  <th className="px-6 py-3.5">Screening Score</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCandidates.map((candidate) => {
                  const latestScreening =
                    latestScreeningByCandidate.get(candidate.id) ?? null
                  const primaryEdu = candidate.education[0]

                  return (
                    <tr
                      key={candidate.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-900">
                          {candidate.full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {candidate.email || 'No email'}
                        </p>
                      </td>

                      <td className="px-6 py-4">
                        {candidate.skills.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {candidate.skills.slice(0, 4).map((skill) => (
                              <span
                                key={skill}
                                className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"
                              >
                                {skill}
                              </span>
                            ))}
                            {candidate.skills.length > 4 && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                +{candidate.skills.length - 4}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">None</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-600">
                        {primaryEdu ? (
                          <div>
                            <p className="font-medium text-slate-800">
                              {primaryEdu.degree}
                            </p>
                            {primaryEdu.institution && (
                              <p className="text-slate-500">
                                {primaryEdu.institution}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">Not listed</span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4">
                        {latestScreening ? (
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-blue-700">
                              {latestScreening.total_score.toFixed(1)}%
                            </span>
                            <StatusBadge
                              status={latestScreening.human_review_status}
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Not screened
                          </span>
                        )}
                      </td>

                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleViewCandidate(candidate.id)
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => setCandidateToDelete(candidate)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Profile detail modal */}
      {isDetailOpen && (
        <CandidateDetailModal
          candidate={detailCandidate}
          latestScreening={
            detailCandidate
              ? (latestScreeningByCandidate.get(detailCandidate.id) ?? null)
              : null
          }
          isLoading={isDetailLoading}
          errorMessage={detailError}
          onClose={() => setIsDetailOpen(false)}
        />
      )}

      {/* Delete confirmation modal */}
      {candidateToDelete && (
        <DeleteCandidateModal
          candidate={candidateToDelete}
          isDeleting={isDeleting}
          onCancel={() => setCandidateToDelete(null)}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  )
}
