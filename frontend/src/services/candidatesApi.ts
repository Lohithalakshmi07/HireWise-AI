import { apiFetch, parseApiError } from './api'
import type { ReviewStatus } from '../data/mockDashboardData'
import type { CandidateRecord } from './resumesApi'

export interface ScreeningSummaryRecord {
  id: number
  candidate_id: number
  job_description_id: number
  total_score: number
  human_review_status: ReviewStatus
  created_at: string
}

export async function fetchCandidates(): Promise<CandidateRecord[]> {
  const response = await apiFetch('/api/candidates')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as CandidateRecord[]
}

export async function fetchCandidateById(
  candidateId: number,
): Promise<CandidateRecord> {
  const response = await apiFetch(`/api/candidates/${candidateId}`)
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as CandidateRecord
}

export async function deleteCandidate(candidateId: number): Promise<void> {
  const response = await apiFetch(`/api/candidates/${candidateId}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
}

export async function fetchAllScreenings(): Promise<ScreeningSummaryRecord[]> {
  const response = await apiFetch('/api/screenings')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as ScreeningSummaryRecord[]
}
