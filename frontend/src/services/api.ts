export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://127.0.0.1:8000'

export const AUTH_TOKEN_STORAGE_KEY = 'hirewise_auth_token'
export const AUTH_USER_STORAGE_KEY = 'hirewise_auth_user'
export const UNAUTHORIZED_EVENT = 'hirewise:unauthorized'

export interface RecruiterUser {
  id: number
  email: string
  full_name: string
  role: string
  is_active: boolean
  created_at: string
}

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function getStoredUser(): RecruiterUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as RecruiterUser) : null
  } catch {
    return null
  }
}

export function setAuthSession(token: string, user: RecruiterUser): void {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
  localStorage.setItem(AUTH_USER_STORAGE_KEY, JSON.stringify(user))
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
  localStorage.removeItem(AUTH_USER_STORAGE_KEY)
}

export async function parseApiError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>
    }
    if (typeof data.detail === 'string') {
      return data.detail
    }
    if (Array.isArray(data.detail) && data.detail[0]?.msg) {
      return data.detail[0].msg
    }
  } catch {
    // Ignore JSON parse errors and fall back to status code
  }
  return `Request failed with status ${response.status}`
}

export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const token = getAuthToken()
  const headers = new Headers(init.headers)
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  })

  if (
    response.status === 401 &&
    path !== '/api/auth/login' &&
    path !== '/api/auth/register'
  ) {
    clearAuthSession()
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))
  }

  return response
}

export interface HealthResponse {
  status: string
  service: string
  message: string
}

export interface GeminiHealthResponse {
  status: string
  configured: boolean
  model: string
  reply: string
}

export async function fetchBackendHealth(): Promise<HealthResponse> {
  const response = await apiFetch('/api/health')

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as HealthResponse
}

export async function fetchGeminiHealth(): Promise<GeminiHealthResponse> {
  const response = await apiFetch('/api/health/gemini')

  if (!response.ok) {
    throw new Error(await parseApiError(response))
  }

  return (await response.json()) as GeminiHealthResponse
}
