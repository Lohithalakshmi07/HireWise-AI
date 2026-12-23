import {
  Activity,
  CheckCircle2,
  Info,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  fetchBackendHealth,
  fetchGeminiHealth,
  type GeminiHealthResponse,
  type HealthResponse,
} from '../services/api'

interface HealthCheckState<T> {
  status: 'idle' | 'loading' | 'ok' | 'error'
  data: T | null
  error: string | null
}

function formatDate(isoString: string | undefined): string {
  if (!isoString) return '—'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function SettingsPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const [backendHealth, setBackendHealth] = useState<
    HealthCheckState<HealthResponse>
  >({
    status: 'loading',
    data: null,
    error: null,
  })

  const [geminiHealth, setGeminiHealth] = useState<
    HealthCheckState<GeminiHealthResponse>
  >({
    status: 'loading',
    data: null,
    error: null,
  })

  const [isSigningOut, setIsSigningOut] = useState(false)

  const runHealthChecks = useCallback(async () => {
    setBackendHealth({ status: 'loading', data: null, error: null })
    setGeminiHealth({ status: 'loading', data: null, error: null })

    const [backendResult, geminiResult] = await Promise.allSettled([
      fetchBackendHealth(),
      fetchGeminiHealth(),
    ])

    if (backendResult.status === 'fulfilled') {
      setBackendHealth({
        status: 'ok',
        data: backendResult.value,
        error: null,
      })
    } else {
      setBackendHealth({
        status: 'error',
        data: null,
        error:
          backendResult.reason instanceof Error
            ? backendResult.reason.message
            : 'Unable to reach backend API.',
      })
    }

    if (geminiResult.status === 'fulfilled') {
      setGeminiHealth({
        status: 'ok',
        data: geminiResult.value,
        error: null,
      })
    } else {
      setGeminiHealth({
        status: 'error',
        data: null,
        error:
          geminiResult.reason instanceof Error
            ? geminiResult.reason.message
            : 'Gemini connectivity check failed.',
      })
    }
  }, [])

  useEffect(() => {
    void runHealthChecks()
  }, [runHealthChecks])

  async function handleLogout() {
    setIsSigningOut(true)
    try {
      await logout()
      navigate('/login', { replace: true })
    } finally {
      setIsSigningOut(false)
    }
  }

  const isChecking =
    backendHealth.status === 'loading' || geminiHealth.status === 'loading'

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Settings
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Recruiter account details, live service health checks, and candidate
            data privacy controls.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void runHealthChecks()}
            disabled={isChecking}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`}
            />
            Re-check Connections
          </button>

          <button
            type="button"
            onClick={() => void handleLogout()}
            disabled={isSigningOut}
            className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-medium text-rose-700 shadow-xs transition hover:bg-rose-100 disabled:opacity-60"
          >
            <LogOut className="h-4 w-4" />
            {isSigningOut ? 'Signing out...' : 'Sign Out'}
          </button>
        </div>
      </div>

      {/* Recruiter Profile + Account Security */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recruiter Profile */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Recruiter Profile
              </h3>
              <p className="text-xs text-slate-500">
                Your authenticated recruiter account details
              </p>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Full Name
              </dt>
              <dd className="font-semibold text-slate-900">
                {user?.full_name ?? '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Email
              </dt>
              <dd className="text-slate-700">{user?.email ?? '—'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Role
              </dt>
              <dd className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-blue-700">
                {user?.role ?? 'recruiter'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Account Status
              </dt>
              <dd
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  user?.is_active
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    user?.is_active ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {user?.is_active ? 'Active' : 'Inactive'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Member Since
              </dt>
              <dd className="text-slate-700">{formatDate(user?.created_at)}</dd>
            </div>
          </dl>
        </section>

        {/* Account Security */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Account Security
              </h3>
              <p className="text-xs text-slate-500">
                Session authentication and backend access controls
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50/60 p-3.5">
              <p className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Active Recruiter Session
              </p>
              <p className="mt-1 text-xs text-emerald-700">
                Candidate profiles, resumes, job descriptions, and screening
                decisions are protected by recruiter authentication.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs text-slate-600">
              <p className="font-semibold text-slate-800">
                Data &amp; Access Protection
              </p>
              <p className="mt-1 leading-relaxed">
                Your account credentials are securely protected and never
                exposed in the workspace. Sign out below whenever you finish
                your session or need to switch accounts.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Backend & Gemini Connection Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              System &amp; AI Connection Status
            </h3>
            <p className="text-xs text-slate-500">
              Live service connectivity status
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Backend status */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Backend API
              </span>
              {backendHealth.status === 'loading' && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                  Checking...
                </span>
              )}
              {backendHealth.status === 'ok' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected
                </span>
              )}
              {backendHealth.status === 'error' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  <XCircle className="h-3.5 w-3.5" />
                  Unavailable
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {backendHealth.status === 'ok' && backendHealth.data
                ? `${backendHealth.data.service}: ${backendHealth.data.message}`
                : backendHealth.status === 'error'
                  ? backendHealth.error
                  : 'Verifying backend API responsiveness...'}
            </p>
          </div>

          {/* Gemini status */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <Sparkles className="h-4 w-4 text-blue-600" />
                Google Gemini AI
              </span>
              {geminiHealth.status === 'loading' && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                  Checking...
                </span>
              )}
              {geminiHealth.status === 'ok' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected
                </span>
              )}
              {geminiHealth.status === 'error' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  <XCircle className="h-3.5 w-3.5" />
                  Unavailable
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-600">
              {geminiHealth.status === 'ok' && geminiHealth.data
                ? 'AI resume parsing and candidate matching service is connected.'
                : geminiHealth.status === 'error'
                  ? geminiHealth.error
                  : 'Checking AI service connectivity...'}
            </p>
          </div>
        </div>
      </section>

      {/* Application Info + Data Privacy */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Application Information */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Info className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Application Information
              </h3>
              <p className="text-xs text-slate-500">
                Platform version and scoring overview
              </p>
            </div>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Application Name
              </dt>
              <dd className="font-semibold text-slate-900">HireWise AI</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Version
              </dt>
              <dd className="font-mono text-xs text-slate-700">0.1.0</dd>
            </div>
            <div className="py-3">
              <dt className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Description
              </dt>
              <dd className="mt-1 text-xs leading-relaxed text-slate-600">
                Explainable AI candidate screening and ranking workspace.
                Evaluates candidates across five weighted categories (Technical
                Skills 40%, Relevant Experience 25%, Education 15%, Projects 15%,
                Certifications 5%) with mandatory human-in-the-loop review.
              </dd>
            </div>
          </dl>
        </section>

        {/* Privacy & Candidate Data Handling */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Privacy &amp; Candidate Data Handling
              </h3>
              <p className="text-xs text-slate-500">
                How resumes and candidate profiles are processed
              </p>
            </div>
          </div>

          <ul className="mt-4 list-disc space-y-2.5 pl-4 text-xs leading-relaxed text-slate-600">
            <li>
              <strong>Duplicate Detection &amp; Storage:</strong> Uploaded PDF
              and DOCX resumes are hashed with SHA-256 to prevent duplicate file
              storage and duplicate candidate records.
            </li>
            <li>
              <strong>Identifier-Free AI Matching:</strong> When evaluating a
              candidate against a job description, personal identifiers (name,
              email, phone) are excluded from the Gemini matching prompt.
            </li>
            <li>
              <strong>Human-in-the-Loop Decisions:</strong> AI evaluations never
              automatically reject or shortlist candidates; every screening
              starts as <em>Pending Review</em> for a human recruiter to decide.
            </li>
            <li>
              <strong>Access Control:</strong> Candidate records, resume files,
              and screening results are accessible only to authenticated
              recruiters.
            </li>
          </ul>
        </section>
      </div>
    </div>
  )
}
