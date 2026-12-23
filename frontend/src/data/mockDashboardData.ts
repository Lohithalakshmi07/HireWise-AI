// Sample/mock data for Phase 4 Step 1 (Dashboard UI).
// Real API integration will replace this in a subsequent step.

export type ReviewStatus =
  | 'pending_review'
  | 'reviewed'
  | 'shortlisted'
  | 'rejected'

export interface DashboardStat {
  id: string
  label: string
  value: string
  change: string
  trend: 'up' | 'neutral'
  iconKey: 'jobs' | 'candidates' | 'screenings' | 'score'
}

export interface RecentCandidate {
  id: number
  fullName: string
  roleApplied: string
  topSkills: string[]
  matchScore: number
  reviewStatus: ReviewStatus
  submittedAt: string
}

export interface ScreeningBreakdown {
  status: ReviewStatus
  label: string
  count: number
  percentage: number
  barColor: string
}

export interface RankedCandidatePreview {
  rank: number
  candidateName: string
  jobTitle: string
  totalScore: number
  technicalScore: number
  experienceScore: number
  reviewStatus: ReviewStatus
}

export const MOCK_DASHBOARD_STATS: DashboardStat[] = [
  {
    id: 'active-jobs',
    label: 'Active Job Openings',
    value: '12',
    change: '+3 this week',
    trend: 'up',
    iconKey: 'jobs',
  },
  {
    id: 'total-candidates',
    label: 'Total Candidates',
    value: '148',
    change: '+18 this week',
    trend: 'up',
    iconKey: 'candidates',
  },
  {
    id: 'pending-reviews',
    label: 'Pending Human Reviews',
    value: '24',
    change: 'Awaiting recruiter',
    trend: 'neutral',
    iconKey: 'screenings',
  },
  {
    id: 'avg-score',
    label: 'Average Match Score',
    value: '78.4%',
    change: '+2.1% vs last month',
    trend: 'up',
    iconKey: 'score',
  },
]

export const MOCK_RECENT_CANDIDATES: RecentCandidate[] = [
  {
    id: 101,
    fullName: 'Priya Sharma',
    roleApplied: 'Senior Python Backend Engineer',
    topSkills: ['Python', 'FastAPI', 'PostgreSQL'],
    matchScore: 91.2,
    reviewStatus: 'shortlisted',
    submittedAt: '2 hours ago',
  },
  {
    id: 102,
    fullName: 'Marcus Chen',
    roleApplied: 'Full Stack TypeScript Developer',
    topSkills: ['React', 'TypeScript', 'Node.js'],
    matchScore: 86.5,
    reviewStatus: 'pending_review',
    submittedAt: '4 hours ago',
  },
  {
    id: 103,
    fullName: 'Elena Vance',
    roleApplied: 'Senior Python Backend Engineer',
    topSkills: ['Python', 'SQLAlchemy', 'Docker'],
    matchScore: 84.3,
    reviewStatus: 'reviewed',
    submittedAt: 'Yesterday',
  },
  {
    id: 104,
    fullName: 'Jordan Patel',
    roleApplied: 'Data Platform Engineer',
    topSkills: ['Python', 'SQL', 'Airflow'],
    matchScore: 76.8,
    reviewStatus: 'pending_review',
    submittedAt: 'Yesterday',
  },
  {
    id: 105,
    fullName: 'Sofia Rodriguez',
    roleApplied: 'Frontend UI Engineer',
    topSkills: ['React', 'Tailwind CSS', 'Vite'],
    matchScore: 64.0,
    reviewStatus: 'rejected',
    submittedAt: '2 days ago',
  },
]

export const MOCK_SCREENING_SUMMARY: ScreeningBreakdown[] = [
  {
    status: 'pending_review',
    label: 'Pending Review',
    count: 24,
    percentage: 38,
    barColor: 'bg-amber-500',
  },
  {
    status: 'reviewed',
    label: 'Reviewed',
    count: 16,
    percentage: 25,
    barColor: 'bg-blue-500',
  },
  {
    status: 'shortlisted',
    label: 'Shortlisted',
    count: 18,
    percentage: 28,
    barColor: 'bg-emerald-500',
  },
  {
    status: 'rejected',
    label: 'Rejected',
    count: 6,
    percentage: 9,
    barColor: 'bg-slate-400',
  },
]

export const MOCK_RANKING_OVERVIEW: RankedCandidatePreview[] = [
  {
    rank: 1,
    candidateName: 'Priya Sharma',
    jobTitle: 'Senior Python Backend Engineer',
    totalScore: 91.2,
    technicalScore: 95,
    experienceScore: 88,
    reviewStatus: 'shortlisted',
  },
  {
    rank: 2,
    candidateName: 'Marcus Chen',
    jobTitle: 'Full Stack TypeScript Developer',
    totalScore: 86.5,
    technicalScore: 90,
    experienceScore: 82,
    reviewStatus: 'pending_review',
  },
  {
    rank: 3,
    candidateName: 'Elena Vance',
    jobTitle: 'Senior Python Backend Engineer',
    totalScore: 84.3,
    technicalScore: 88,
    experienceScore: 80,
    reviewStatus: 'reviewed',
  },
  {
    rank: 4,
    candidateName: 'Jordan Patel',
    jobTitle: 'Data Platform Engineer',
    totalScore: 76.8,
    technicalScore: 78,
    experienceScore: 75,
    reviewStatus: 'pending_review',
  },
]
