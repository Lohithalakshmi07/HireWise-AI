import { Building2, Eye, Pencil, Trash2 } from 'lucide-react'
import type { JobDescription } from '../../services/jobsApi'

interface JobCardProps {
  job: JobDescription
  isDeleting: boolean
  onView: (job: JobDescription) => void
  onEdit: (job: JobDescription) => void
  onDelete: (job: JobDescription) => void
}

export function JobCard({
  job,
  isDeleting,
  onView,
  onEdit,
  onDelete,
}: JobCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-blue-200 hover:shadow-sm">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              {job.title}
            </h3>
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Building2 className="h-3.5 w-3.5 text-blue-600" />
              {job.company_name || 'General Department'}
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-sm text-slate-600">
          {job.description}
        </p>

        {/* Required skills */}
        {job.required_skills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {job.required_skills.slice(0, 5).map((skill) => (
              <span
                key={skill}
                className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700"
              >
                {skill}
              </span>
            ))}
            {job.required_skills.length > 5 && (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                +{job.required_skills.length - 5} more
              </span>
            )}
          </div>
        )}

        {/* Responsibilities preview */}
        {job.responsibilities.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Key Responsibilities
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-slate-600">
              {job.responsibilities.slice(0, 2).map((item, idx) => (
                <li key={`${idx}-${item}`} className="truncate">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={() => onView(job)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
        >
          <Eye className="h-3.5 w-3.5" />
          View
        </button>
        <button
          type="button"
          onClick={() => onEdit(job)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-700 transition hover:bg-blue-100"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(job)}
          disabled={isDeleting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {isDeleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </article>
  )
}
