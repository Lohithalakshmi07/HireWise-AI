import { X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { JobDescription, JobPayload } from '../../services/jobsApi'

interface JobFormModalProps {
  initialJob: JobDescription | null
  isSubmitting: boolean
  apiError: string | null
  onClose: () => void
  onSubmit: (payload: JobPayload) => Promise<void>
}

export function JobFormModal({
  initialJob,
  isSubmitting,
  apiError,
  onClose,
  onSubmit,
}: JobFormModalProps) {
  const isEditing = initialJob !== null

  const [title, setTitle] = useState(initialJob?.title ?? '')
  const [companyName, setCompanyName] = useState(initialJob?.company_name ?? '')
  const [description, setDescription] = useState(initialJob?.description ?? '')
  const [skillsText, setSkillsText] = useState(
    initialJob?.required_skills.join(', ') ?? '',
  )
  const [requiredExperience, setRequiredExperience] = useState(
    initialJob?.required_experience ?? '',
  )
  const [requiredEducation, setRequiredEducation] = useState(
    initialJob?.required_education ?? '',
  )
  const [responsibilitiesText, setResponsibilitiesText] = useState(
    initialJob?.responsibilities.join('\n') ?? '',
  )
  const [validationError, setValidationError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setValidationError(null)

    const trimmedTitle = title.trim()
    const trimmedDescription = description.trim()

    if (!trimmedTitle) {
      setValidationError('Job title is required.')
      return
    }
    if (!trimmedDescription) {
      setValidationError('Job description is required.')
      return
    }

    const requiredSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

    const responsibilities = responsibilitiesText
      .split('\n')
      .map((r) => r.trim())
      .filter(Boolean)

    await onSubmit({
      title: trimmedTitle,
      company_name: companyName.trim() || null,
      description: trimmedDescription,
      required_skills: requiredSkills,
      required_experience: requiredExperience.trim() || null,
      required_education: requiredEducation.trim() || null,
      responsibilities,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h3 className="text-lg font-semibold text-slate-900">
            {isEditing ? 'Edit Job Description' : 'Create New Job'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4 p-6">
          {(validationError || apiError) && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {validationError ?? apiError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Job Title <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Senior Python Backend Engineer"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Company / Department
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g. Platform Engineering"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Description <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize the role, team, and core objectives..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Required Skills{' '}
              <span className="text-xs font-normal text-slate-500">
                (comma-separated)
              </span>
            </label>
            <input
              type="text"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              placeholder="e.g. Python, FastAPI, SQL, Docker"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Required Experience
              </label>
              <input
                type="text"
                value={requiredExperience}
                onChange={(e) => setRequiredExperience(e.target.value)}
                placeholder="e.g. 2+ years"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Required Education
              </label>
              <input
                type="text"
                value={requiredEducation}
                onChange={(e) => setRequiredEducation(e.target.value)}
                placeholder="e.g. Bachelor's in Computer Science"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Responsibilities{' '}
              <span className="text-xs font-normal text-slate-500">
                (one per line)
              </span>
            </label>
            <textarea
              rows={3}
              value={responsibilitiesText}
              onChange={(e) => setResponsibilitiesText(e.target.value)}
              placeholder={'Design REST APIs\nIntegrate Gemini screening services'}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting
                ? 'Saving...'
                : isEditing
                  ? 'Save Changes'
                  : 'Create Job'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
