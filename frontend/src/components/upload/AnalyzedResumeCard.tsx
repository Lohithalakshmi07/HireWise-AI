import {
  Award,
  Briefcase,
  CheckCircle2,
  FileText,
  FolderGit2,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Save,
  Trash2,
  XCircle,
} from 'lucide-react'
import type { ResumeAnalyzeResponse } from '../../services/resumesApi'

export type UploadItemStatus =
  | 'analyzing'
  | 'analyzed'
  | 'saving'
  | 'saved'
  | 'error'

export interface UploadQueueItem {
  localId: string
  filename: string
  fileSizeBytes: number
  status: UploadItemStatus
  progressPercent: number
  errorMessage: string | null
  analysis: ResumeAnalyzeResponse | null
  savedCandidateId: number | null
}

interface AnalyzedResumeCardProps {
  item: UploadQueueItem
  onSaveCandidate: (localId: string) => void
  onRemove: (localId: string) => void
}

export function AnalyzedResumeCard({
  item,
  onSaveCandidate,
  onRemove,
}: AnalyzedResumeCardProps) {
  const candidate = item.analysis?.candidate ?? null

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      {/* File header & status */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <FileText className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900">
              {item.filename}
            </h3>
            <p className="text-xs text-slate-500">
              {(item.fileSizeBytes / 1024).toFixed(1)} KB
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {item.status === 'analyzing' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Analyzing...
            </span>
          )}

          {item.status === 'analyzed' && candidate && (
            <button
              type="button"
              onClick={() => onSaveCandidate(item.localId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Save className="h-3.5 w-3.5" />
              Save Candidate
            </button>
          )}

          {item.status === 'saving' && (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white opacity-70"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving...
            </button>
          )}

          {item.status === 'saved' && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Candidate Saved
            </span>
          )}

          <button
            type="button"
            onClick={() => onRemove(item.localId)}
            disabled={item.status === 'analyzing' || item.status === 'saving'}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40"
            aria-label={`Remove ${item.filename}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Progress bar while analyzing */}
      {item.status === 'analyzing' && (
        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${item.progressPercent}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            Reading resume and organizing candidate details...
          </p>
        </div>
      )}

      {/* Error banner */}
      {item.errorMessage && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{item.errorMessage}</span>
        </div>
      )}

      {/* Extracted structured candidate profile */}
      {candidate && (
        <div className="mt-5 space-y-5 text-sm">
          {/* Contact Information */}
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Contact Information
            </h4>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-base font-bold text-slate-900">
                {candidate.full_name}
              </p>
              <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-blue-600" />
                  {candidate.email || 'Not provided'}
                </span>
                {candidate.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5 text-blue-600" />
                    {candidate.phone}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Skills */}
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Skills ({candidate.skills.length})
            </h4>
            {candidate.skills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {candidate.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-500">No skills extracted.</p>
            )}
          </div>

          {/* Experience & Education */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Briefcase className="h-3.5 w-3.5 text-blue-600" />
                Experience ({candidate.experience.length})
              </h4>
              {candidate.experience.length > 0 ? (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {candidate.experience.map((exp, idx) => (
                    <li
                      key={`${idx}-${exp.role}`}
                      className="border-l-2 border-blue-200 pl-3"
                    >
                      <p className="font-semibold text-slate-900">{exp.role}</p>
                      <p className="text-slate-500">
                        {[exp.company, exp.duration].filter(Boolean).join(' · ') ||
                          'Details not specified'}
                      </p>
                      {exp.description && (
                        <p className="mt-0.5 text-slate-600">{exp.description}</p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No experience entries extracted.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                Education ({candidate.education.length})
              </h4>
              {candidate.education.length > 0 ? (
                <ul className="mt-3 space-y-2.5 text-xs">
                  {candidate.education.map((edu, idx) => (
                    <li
                      key={`${idx}-${edu.degree}`}
                      className="border-l-2 border-slate-200 pl-3"
                    >
                      <p className="font-semibold text-slate-900">{edu.degree}</p>
                      <p className="text-slate-500">
                        {[edu.institution, edu.field_of_study, edu.graduation_year]
                          .filter(Boolean)
                          .join(' · ') || 'Details not specified'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No education entries extracted.
                </p>
              )}
            </div>
          </div>

          {/* Projects & Certifications */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <FolderGit2 className="h-3.5 w-3.5 text-blue-600" />
                Projects ({candidate.projects.length})
              </h4>
              {candidate.projects.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {candidate.projects.map((proj, idx) => (
                    <li key={`${idx}-${proj.name}`}>
                      <p className="font-semibold text-slate-900">{proj.name}</p>
                      {proj.description && (
                        <p className="text-slate-600">{proj.description}</p>
                      )}
                      {proj.technologies.length > 0 && (
                        <p className="mt-0.5 text-slate-500">
                          Tech: {proj.technologies.join(', ')}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No projects extracted.
                </p>
              )}
            </div>

            <div className="rounded-lg border border-slate-200 p-4">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <Award className="h-3.5 w-3.5 text-blue-600" />
                Certifications ({candidate.certifications.length})
              </h4>
              {candidate.certifications.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs">
                  {candidate.certifications.map((cert, idx) => (
                    <li key={`${idx}-${cert.name}`}>
                      <p className="font-semibold text-slate-900">{cert.name}</p>
                      <p className="text-slate-500">
                        {[cert.issuer, cert.year].filter(Boolean).join(' · ') ||
                          'Issuer not specified'}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  No certifications extracted.
                </p>
              )}
            </div>
          </div>

        </div>
      )}
    </article>
  )
}
