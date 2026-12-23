import { apiFetch, parseApiError } from './api'
import type { ReviewStatus } from '../data/mockDashboardData'

export type MatchTier = 'strong' | 'moderate' | 'low'

export function getMatchTierInfo(score: number): {
  tier: MatchTier
  label: string
  rangeLabel: string
  badgeClassName: string
} {
  if (score >= 75) {
    return {
      tier: 'strong',
      label: 'Strong Match',
      rangeLabel: '75–100%',
      badgeClassName: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    }
  }
  if (score >= 50) {
    return {
      tier: 'moderate',
      label: 'Moderate Match',
      rangeLabel: '50–74%',
      badgeClassName: 'bg-amber-50 text-amber-700 ring-amber-200',
    }
  }
  return {
    tier: 'low',
    label: 'Low Match',
    rangeLabel: '0–49%',
    badgeClassName: 'bg-rose-50 text-rose-700 ring-rose-200',
  }
}

export interface ScreeningResult {
  id: number
  candidate_id: number
  job_description_id: number
  technical_skills_score: number
  relevant_experience_score: number
  education_score: number
  projects_score: number
  certifications_score: number
  total_score: number
  explanation: string
  human_review_status: ReviewStatus
  created_at: string
}

export interface ScreeningMatchResponse {
  screening: ScreeningResult
  strengths: string[]
  skill_gaps: string[]
  match_tier: MatchTier
  is_rerun: boolean
}

export async function fetchScreenings(): Promise<ScreeningResult[]> {
  const response = await apiFetch('/api/screenings')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as ScreeningResult[]
}

export async function updateScreeningReview(
  screeningId: number,
  humanReviewStatus: ReviewStatus,
): Promise<ScreeningResult> {
  const response = await apiFetch(`/api/screenings/${screeningId}/review`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ human_review_status: humanReviewStatus }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as ScreeningResult
}

export async function runAiMatch(
  candidateId: number,
  jobDescriptionId: number,
  rerun = false,
): Promise<ScreeningMatchResponse> {
  const response = await apiFetch('/api/screenings/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidate_id: candidateId,
      job_description_id: jobDescriptionId,
      rerun,
    }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as ScreeningMatchResponse
}
