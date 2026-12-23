import { apiFetch, parseApiError } from './api'
import type { ReviewStatus } from '../data/mockDashboardData'

export interface DashboardScreeningBreakdown {
  status: ReviewStatus
  label: string
  count: number
  percentage: number
}

export interface DashboardRankedPreview {
  rank: number
  screening_id: number
  candidate_id: number
  candidate_name: string
  job_id: number
  job_title: string
  total_score: number
  technical_skills_score: number
  relevant_experience_score: number
  human_review_status: ReviewStatus
}

export interface DashboardRecentCandidate {
  id: number
  full_name: string
  top_skills: string[]
  latest_job_title: string | null
  latest_match_score: number | null
  latest_review_status: ReviewStatus | null
  created_at: string
}

export interface DashboardSummaryResponse {
  active_jobs_count: number
  total_candidates_count: number
  total_screenings_count: number
  pending_reviews_count: number
  average_match_score: number | null
  screening_summary: DashboardScreeningBreakdown[]
  ranking_overview: DashboardRankedPreview[]
  recent_candidates: DashboardRecentCandidate[]
}

export async function fetchDashboardSummary(): Promise<DashboardSummaryResponse> {
  const response = await apiFetch('/api/dashboard/summary')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as DashboardSummaryResponse
}
