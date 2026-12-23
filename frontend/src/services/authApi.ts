import {
  apiFetch,
  parseApiError,
  type RecruiterUser,
} from './api'

export interface AuthTokenResponse {
  access_token: string
  token_type: string
  user: RecruiterUser
}

export async function loginRecruiter(
  email: string,
  password: string,
): Promise<AuthTokenResponse> {
  const response = await apiFetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as AuthTokenResponse
}

export async function registerRecruiter(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthTokenResponse> {
  const response = await apiFetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
    }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as AuthTokenResponse
}

export async function fetchCurrentRecruiter(): Promise<RecruiterUser> {
  const response = await apiFetch('/api/auth/me')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as RecruiterUser
}

export async function logoutRecruiter(): Promise<void> {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' })
  } catch {
    // Ignore network errors on stateless sign-out
  }
}

export async function loginCandidate(
  email: string,
  password: string,
): Promise<AuthTokenResponse> {
  const response = await apiFetch('/api/auth/candidate/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as AuthTokenResponse
}

export async function registerCandidate(
  fullName: string,
  email: string,
  password: string,
): Promise<AuthTokenResponse> {
  const response = await apiFetch('/api/auth/candidate/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      full_name: fullName,
      email,
      password,
    }),
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as AuthTokenResponse
}

export interface CandidatePortalStatus {
  full_name: string
  email: string
  has_resume: boolean
  original_filename: string | null
  uploaded_at: string | null
}

export interface CandidateResumeUploadResponse {
  message: string
  original_filename: string
  uploaded_at: string
}

export async function fetchCandidatePortalStatus(): Promise<CandidatePortalStatus> {
  const response = await apiFetch('/api/candidate-portal/me')
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as CandidatePortalStatus
}

export async function uploadCandidatePortalResume(
  file: File,
): Promise<CandidateResumeUploadResponse> {
  const formData = new FormData()
  formData.append('file', file)

  const response = await apiFetch('/api/candidate-portal/upload-resume', {
    method: 'POST',
    body: formData,
  })
  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }
  return (await response.json()) as CandidateResumeUploadResponse
}
