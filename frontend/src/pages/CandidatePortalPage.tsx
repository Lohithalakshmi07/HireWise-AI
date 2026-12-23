import {
  CheckCircle2,
  FileText,
  FileUp,
  LogOut,
  Mail,
  Sparkles,
  User,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  fetchCandidatePortalStatus,
  uploadCandidatePortalResume,
  type CandidatePortalStatus,
} from '../services/authApi'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.docx']

function validateResumeFile(file: File): string | null {
  const lower = file.name.toLowerCase()
  if (!ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return 'Unsupported file type. Please choose a PDF or DOCX file.'
  }
  if (file.size === 0) {
    return 'The selected file is empty.'
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File is too large. Maximum allowed size is 5 MB.'
  }
  return null
}

export function CandidatePortalPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const [portalStatus, setPortalStatus] =
    useState<CandidatePortalStatus | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [showThankYouModal, setShowThankYouModal] = useState(false)

  useEffect(() => {
    let cancelled = false
    fetchCandidatePortalStatus()
      .then((data) => {
        if (!cancelled) setPortalStatus(data)
      })
      .catch(() => {
        // Fall back to authenticated user info
      })
    return () => {
      cancelled = true
    }
  }, [])

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setErrorMessage(null)
    const file = event.target.files?.[0] ?? null
    if (!file) {
      setSelectedFile(null)
      return
    }
    const validationError = validateResumeFile(file)
    if (validationError) {
      setErrorMessage(validationError)
      setSelectedFile(null)
      event.target.value = ''
      return
    }
    setSelectedFile(file)
  }

  async function handleUpload(event: FormEvent) {
    event.preventDefault()
    if (!selectedFile) {
      setErrorMessage('Please select a PDF or DOCX resume file first.')
      return
    }

    setIsUploading(true)
    setErrorMessage(null)
    try {
      const res = await uploadCandidatePortalResume(selectedFile)
      setPortalStatus((prev) => ({
        full_name: prev?.full_name ?? user?.full_name ?? 'Candidate',
        email: prev?.email ?? user?.email ?? '',
        has_resume: true,
        original_filename: res.original_filename,
        uploaded_at: res.uploaded_at,
      }))
      setSelectedFile(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      setShowThankYouModal(true)
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to upload resume.',
      )
    } finally {
      setIsUploading(false)
    }
  }

  async function handleLogout() {
    await logout()
    navigate('/candidate/login', { replace: true })
  }

  const displayName = portalStatus?.full_name ?? user?.full_name ?? 'Candidate'
  const displayEmail = portalStatus?.email ?? user?.email ?? ''

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900">
                HireWise AI
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                Candidate Portal
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
        {/* Welcome & Account Card */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome, {displayName}!
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload your latest resume below so our recruitment team can review
            your profile.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-center gap-2.5 text-sm">
              <User className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Candidate Name
                </p>
                <p className="font-semibold text-slate-900">{displayName}</p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Mail className="h-4 w-4 text-blue-600" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Email Address
                </p>
                <p className="font-medium text-slate-700">{displayEmail}</p>
              </div>
            </div>
          </div>

          {portalStatus?.has_resume && portalStatus.original_filename && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Submitted resume on file:{' '}
                <strong>{portalStatus.original_filename}</strong>
              </span>
            </div>
          )}
        </section>

        {/* Resume Upload Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Submit Your Resume
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Supported formats: PDF and DOCX (maximum 5 MB).
          </p>

          {errorMessage && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              {errorMessage}
            </div>
          )}

          <form
            onSubmit={(e) => void handleUpload(e)}
            className="mt-5 space-y-4"
          >
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/60 px-6 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/40">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <FileUp className="h-6 w-6" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-700">
                {selectedFile
                  ? selectedFile.name
                  : 'Click to choose a PDF or DOCX resume'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {selectedFile
                  ? `${(selectedFile.size / 1024).toFixed(1)} KB ready to upload`
                  : 'PDF or DOCX up to 5 MB'}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>

            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <FileText className="h-3.5 w-3.5" />
                {selectedFile ? selectedFile.name : 'No file selected'}
              </span>

              <button
                type="submit"
                disabled={isUploading || !selectedFile}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileUp className="h-4 w-4" />
                {isUploading ? 'Uploading...' : 'Upload Resume'}
              </button>
            </div>
          </form>
        </section>
      </main>

      {/* Thank You Popup */}
      {showThankYouModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="thank-you-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xl">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowThankYouModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close popup"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h3
              id="thank-you-title"
              className="mt-4 text-xl font-bold text-slate-900"
            >
              Thank You!
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Your resume has been submitted successfully. Our recruitment team
              will review your profile.
            </p>
            <button
              type="button"
              onClick={() => setShowThankYouModal(false)}
              className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
