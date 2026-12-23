import { Briefcase, Plus, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { JobCard } from '../components/jobs/JobCard'
import { JobDetailModal } from '../components/jobs/JobDetailModal'
import { JobFormModal } from '../components/jobs/JobFormModal'
import {
  createJob,
  deleteJob,
  fetchJobs,
  updateJob,
  type JobDescription,
  type JobPayload,
} from '../services/jobsApi'

export function JobsPage() {
  const [jobs, setJobs] = useState<JobDescription[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingJob, setEditingJob] = useState<JobDescription | null>(null)
  const [viewingJob, setViewingJob] = useState<JobDescription | null>(null)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formApiError, setFormApiError] = useState<string | null>(null)
  const [deletingJobId, setDeletingJobId] = useState<number | null>(null)

  async function loadJobs() {
    setIsLoading(true)
    setErrorMessage(null)
    try {
      const data = await fetchJobs()
      setJobs(data)
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Failed to load job descriptions.',
      )
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    void loadJobs()
  }, [])

  function openCreateModal() {
    setEditingJob(null)
    setFormApiError(null)
    setIsFormOpen(true)
  }

  function openEditModal(job: JobDescription) {
    setViewingJob(null)
    setEditingJob(job)
    setFormApiError(null)
    setIsFormOpen(true)
  }

  async function handleFormSubmit(payload: JobPayload) {
    setIsSubmitting(true)
    setFormApiError(null)
    try {
      if (editingJob) {
        const updated = await updateJob(editingJob.id, payload)
        setJobs((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item)),
        )
      } else {
        const created = await createJob(payload)
        setJobs((prev) => [created, ...prev])
      }
      setIsFormOpen(false)
      setEditingJob(null)
    } catch (error) {
      setFormApiError(
        error instanceof Error ? error.message : 'Failed to save job.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleDeleteJob(job: JobDescription) {
    const confirmed = window.confirm(
      `Delete "${job.title}"? Any linked screening results will also be removed.`,
    )
    if (!confirmed) return

    setDeletingJobId(job.id)
    setErrorMessage(null)
    try {
      await deleteJob(job.id)
      setJobs((prev) => prev.filter((item) => item.id !== job.id))
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to delete job.',
      )
    } finally {
      setDeletingJobId(null)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Jobs Management
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Create, view, update, and manage open job descriptions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadJobs()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            Refresh
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            New Job
          </button>
        </div>
      </div>

      {/* Error banner */}
      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-800">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadJobs()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
          >
            Retry
          </button>
        </div>
      )}

      {/* Loading state */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="h-5 w-1/2 rounded bg-slate-200" />
              <div className="mt-2 h-3 w-1/3 rounded bg-slate-100" />
              <div className="mt-4 h-10 w-full rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !errorMessage && jobs.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <Briefcase className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No job descriptions yet
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Create your first job opening to start screening candidates.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Create First Job
          </button>
        </div>
      )}

      {/* Jobs grid */}
      {!isLoading && jobs.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              isDeleting={deletingJobId === job.id}
              onView={setViewingJob}
              onEdit={openEditModal}
              onDelete={(item) => void handleDeleteJob(item)}
            />
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      {isFormOpen && (
        <JobFormModal
          initialJob={editingJob}
          isSubmitting={isSubmitting}
          apiError={formApiError}
          onClose={() => setIsFormOpen(false)}
          onSubmit={handleFormSubmit}
        />
      )}

      {/* View details modal */}
      {viewingJob && (
        <JobDetailModal
          job={viewingJob}
          onClose={() => setViewingJob(null)}
          onEdit={openEditModal}
        />
      )}
    </div>
  )
}
