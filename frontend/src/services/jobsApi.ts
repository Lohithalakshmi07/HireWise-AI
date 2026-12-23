import { apiFetch, parseApiError } from './api'

export interface JobDescription {
  id: number
  title: string
  company_name: string | null
  description: string
  required_skills: string[]
  required_experience: string | null
  required_education: string | null
  responsibilities: string[]
  created_at: string
  updated_at: string
}

export interface JobPayload {
  title: string
  company_name: string | null
  description: string
  required_skills: string[]
  required_experience: string | null
  required_education: string | null
  responsibilities: string[]
}

export async function fetchJobs(): Promise<JobDescription[]> {
  const response = await apiFetch('/api/jobs')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as JobDescription[]
}

export async function createJob(payload: JobPayload): Promise<JobDescription> {
  const response = await apiFetch('/api/jobs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as JobDescription
}

export async function updateJob(
  jobId: number,
  payload: Partial<JobPayload>,
): Promise<JobDescription> {
  const response = await apiFetch(`/api/jobs/${jobId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as JobDescription
}

export async function deleteJob(jobId: number): Promise<void> {
  const response = await apiFetch(`/api/jobs/${jobId}`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
}
