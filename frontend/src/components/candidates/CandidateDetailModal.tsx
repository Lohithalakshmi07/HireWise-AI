import {
  Award,
  Briefcase,
  FileText,
  FolderGit2,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  X,
} from 'lucide-react'
import type { ScreeningSummaryRecord } from '../../services/candidatesApi'
import type { CandidateRecord } from '../../services/resumesApi'
import { StatusBadge } from '../common/StatusBadge'

interface CandidateDetailModalProps {
  candidate: CandidateRecord | null
  latestScreening: ScreeningSummaryRecord | null
  isLoading: boolean
  errorMessage: string | null
  onClose: () => void
}

export function CandidateDetailModal({
  candidate,
  latestScreening,
  isLoading,
  errorMessage,
  onClose,
}: CandidateDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              {candidate ? candidate.full_name : 'Candidate Profile'}
            </h3>
            {candidate && (
              <p className="mt-0.5 text-xs text-slate-500">
                Resume: {candidate.original_filename}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          {isLoading && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
              Loading candidate profile...
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {errorMessage}
            </div>
          )}

          {!isLoading && !errorMessage && candidate && (
            <div className="space-y-5 text-sm">
              {/* Contact Information & Screening score */}
              <div className="flex flex-col gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1.5 text-xs text-slate-600">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Contact Information
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-blue-600" />
                    {candidate.email || 'Not provided'}
                  </p>
                  {candidate.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 text-blue-600" />
                      {candidate.phone}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5 text-blue-600" />
                    {candidate.original_filename}
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Latest Screening
                  </p>
                  {latestScreening ? (
                    <div className="mt-1 flex items-center gap-2 sm:justify-end">
                      <span className="text-lg font-bold text-blue-700">
                        {latestScreening.total_score.toFixed(1)}%
                      </span>
                      <StatusBadge
                        status={latestScreening.human_review_status}
                      />
                    </div>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      Not screened yet
                    </p>
                  )}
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
                  <p className="mt-1 text-xs text-slate-500">
                    No skills listed.
                  </p>
                )}
              </div>

              {/* Experience & Education */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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
                          <p className="font-semibold text-slate-900">
                            {exp.role}
                          </p>
                          <p className="text-slate-500">
                            {[exp.company, exp.duration]
                              .filter(Boolean)
                              .join(' · ') || 'Details not specified'}
                          </p>
                          {exp.description && (
                            <p className="mt-0.5 text-slate-600">
                              {exp.description}
                            </p>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      No experience listed.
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
                          <p className="font-semibold text-slate-900">
                            {edu.degree}
                          </p>
                          <p className="text-slate-500">
                            {[
                              edu.institution,
                              edu.field_of_study,
                              edu.graduation_year,
                            ]
                              .filter(Boolean)
                              .join(' · ') || 'Details not specified'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      No education listed.
                    </p>
                  )}
                </div>
              </div>

              {/* Projects & Certifications */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 p-4">
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <FolderGit2 className="h-3.5 w-3.5 text-blue-600" />
                    Projects ({candidate.projects.length})
                  </h4>
                  {candidate.projects.length > 0 ? (
                    <ul className="mt-3 space-y-2 text-xs">
                      {candidate.projects.map((proj, idx) => (
                        <li key={`${idx}-${proj.name}`}>
                          <p className="font-semibold text-slate-900">
                            {proj.name}
                          </p>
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
                      No projects listed.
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
                          <p className="font-semibold text-slate-900">
                            {cert.name}
                          </p>
                          <p className="text-slate-500">
                            {[cert.issuer, cert.year]
                              .filter(Boolean)
                              .join(' · ') || 'Issuer not specified'}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-slate-500">
                      No certifications listed.
                    </p>
                  )}
                </div>
              </div>

            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
