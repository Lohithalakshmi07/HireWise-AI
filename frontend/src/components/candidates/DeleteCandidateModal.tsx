import { AlertTriangle } from 'lucide-react'
import type { CandidateRecord } from '../../services/resumesApi'

interface DeleteCandidateModalProps {
  candidate: CandidateRecord
  isDeleting: boolean
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteCandidateModal({
  candidate,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteCandidateModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Delete Candidate
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              Are you sure you want to delete{' '}
              <strong className="font-semibold text-slate-900">
                {candidate.full_name}
              </strong>
              ? Any linked screening results will also be permanently removed.
            </p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? 'Deleting...' : 'Delete Candidate'}
          </button>
        </div>
      </div>
    </div>
  )
}
