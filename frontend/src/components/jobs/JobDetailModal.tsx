import { Building2, GraduationCap, Clock, X } from 'lucide-react'
import type { JobDescription } from '../../services/jobsApi'

interface JobDetailModalProps {
  job: JobDescription
  onClose: () => void
  onEdit: (job: JobDescription) => void
}

export function JobDetailModal({ job, onClose, onEdit }: JobDetailModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{job.title}</h3>
            {job.company_name && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-slate-500">
                <Building2 className="h-4 w-4 text-blue-600" />
                {job.company_name}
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

        <div className="space-y-5 p-6 text-sm">
          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h4>
            <p className="mt-1.5 whitespace-pre-line text-slate-700">
              {job.description}
            </p>
          </div>

          {(job.required_experience || job.required_education) && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {job.required_experience && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <Clock className="h-3.5 w-3.5 text-blue-600" />
                    Experience
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {job.required_experience}
                  </p>
                </div>
              )}
              {job.required_education && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                    <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                    Education
                  </p>
                  <p className="mt-1 font-medium text-slate-800">
                    {job.required_education}
                  </p>
                </div>
              )}
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Required Skills
            </h4>
            {job.required_skills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {job.required_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-slate-500">No skills specified.</p>
            )}
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Responsibilities
            </h4>
            {job.responsibilities.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-700">
                {job.responsibilities.map((item, idx) => (
                  <li key={`${idx}-${item}`}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-slate-500">
                No responsibilities specified.
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => onEdit(job)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Edit Job
          </button>
        </div>
      </div>
    </div>
  )
}
