import { apiFetch, parseApiError } from './api'

export interface EducationItem {
  degree: string
  institution: string | null
  field_of_study: string | null
  graduation_year: string | null
}

export interface ExperienceItem {
  role: string
  company: string | null
  duration: string | null
  description: string | null
}

export interface ProjectItem {
  name: string
  description: string | null
  technologies: string[]
}

export interface CertificationItem {
  name: string
  issuer: string | null
  year: string | null
}

export interface CandidateCreatePayload {
  full_name: string
  email: string | null
  phone: string | null
  skills: string[]
  education: EducationItem[]
  experience: ExperienceItem[]
  projects: ProjectItem[]
  certifications: CertificationItem[]
  original_filename: string
  resume_hash?: string | null
  extracted_text: string
}

export interface CandidateRecord extends CandidateCreatePayload {
  id: number
  created_at: string
}

export interface ResumeAnalyzeResponse {
  original_filename: string
  file_type: string
  stored_filename: string
  resume_hash: string
  character_count: number
  extracted_text: string
  candidate: CandidateCreatePayload
}

export async function analyzeResumeFile(
  file: File,
): Promise<ResumeAnalyzeResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiFetch('/api/resumes/analyze', {
    method: 'POST',
    body: formData,
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as ResumeAnalyzeResponse
}

export async function saveCandidate(
  payload: CandidateCreatePayload,
): Promise<CandidateRecord> {
  const response = await apiFetch('/api/candidates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as CandidateRecord
}
