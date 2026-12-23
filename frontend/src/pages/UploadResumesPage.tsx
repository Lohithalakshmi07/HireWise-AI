import { useState } from 'react'
import {
  AnalyzedResumeCard,
  type UploadQueueItem,
} from '../components/upload/AnalyzedResumeCard'
import { ResumeDropzone } from '../components/upload/ResumeDropzone'
import { analyzeResumeFile, saveCandidate } from '../services/resumesApi'

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024
const ALLOWED_EXTENSIONS = ['.pdf', '.docx']

function validateFileClientSide(file: File): string | null {
  const lowerName = file.name.toLowerCase()
  const hasAllowedExt = ALLOWED_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  )
  if (!hasAllowedExt) {
    return 'Unsupported file type. Please upload a PDF or DOCX file.'
  }
  if (file.size === 0) {
    return 'The selected file is empty.'
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return 'File is too large. Maximum allowed size is 5 MB.'
  }
  return null
}

async function computeClientFileKey(file: File): Promise<string> {
  try {
    if (window.crypto?.subtle) {
      const buffer = await file.arrayBuffer()
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', buffer)
      const hashArray = Array.from(new Uint8Array(hashBuffer))
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
    }
  } catch {
    // Fallback if crypto.subtle is unavailable
  }
  return `${file.name}:${file.size}:${file.lastModified}`
}

export function UploadResumesPage() {
  const [queue, setQueue] = useState<UploadQueueItem[]>([])
  const [seenFileKeys, setSeenFileKeys] = useState<Set<string>>(new Set())

  function updateItem(
    localId: string,
    updater: (item: UploadQueueItem) => UploadQueueItem,
  ) {
    setQueue((prev) =>
      prev.map((item) => (item.localId === localId ? updater(item) : item)),
    )
  }

  async function processSingleFile(file: File, localId: string) {
    const clientError = validateFileClientSide(file)
    if (clientError) {
      updateItem(localId, (item) => ({
        ...item,
        status: 'error',
        progressPercent: 0,
        errorMessage: clientError,
      }))
      return
    }

    const fileKey = await computeClientFileKey(file)
    let isDuplicateInQueue = false
    setSeenFileKeys((prev) => {
      if (prev.has(fileKey)) {
        isDuplicateInQueue = true
        return prev
      }
      const next = new Set(prev)
      next.add(fileKey)
      return next
    })

    if (isDuplicateInQueue) {
      updateItem(localId, (item) => ({
        ...item,
        status: 'error',
        progressPercent: 0,
        errorMessage:
          'Duplicate resume file detected in upload queue. Please upload a different file.',
      }))
      return
    }

    updateItem(localId, (item) => ({ ...item, progressPercent: 60 }))

    try {
      const analysis = await analyzeResumeFile(file)
      updateItem(localId, (item) => ({
        ...item,
        status: 'analyzed',
        progressPercent: 100,
        analysis,
        errorMessage: null,
      }))
    } catch (error) {
      updateItem(localId, (item) => ({
        ...item,
        status: 'error',
        progressPercent: 0,
        errorMessage:
          error instanceof Error
            ? error.message
            : 'Failed to analyze resume.',
      }))
    }
  }

  function handleFilesSelected(files: File[]) {
    const newItems: Array<{ file: File; item: UploadQueueItem }> = files.map(
      (file) => ({
        file,
        item: {
          localId: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          filename: file.name,
          fileSizeBytes: file.size,
          status: 'analyzing',
          progressPercent: 25,
          errorMessage: null,
          analysis: null,
          savedCandidateId: null,
        },
      }),
    )

    setQueue((prev) => [...newItems.map((entry) => entry.item), ...prev])

    for (const entry of newItems) {
      void processSingleFile(entry.file, entry.item.localId)
    }
  }

  async function handleSaveCandidate(localId: string) {
    const target = queue.find((item) => item.localId === localId)
    if (
      !target ||
      !target.analysis ||
      target.status !== 'analyzed' ||
      target.savedCandidateId !== null
    ) {
      return
    }

    updateItem(localId, (item) => ({
      ...item,
      status: 'saving',
      errorMessage: null,
    }))

    try {
      const saved = await saveCandidate(target.analysis.candidate)
      updateItem(localId, (item) => ({
        ...item,
        status: 'saved',
        savedCandidateId: saved.id,
      }))
    } catch (error) {
      updateItem(localId, (item) => ({
        ...item,
        status: 'analyzed',
        errorMessage:
          error instanceof Error
            ? error.message
            : 'Failed to save candidate.',
      }))
    }
  }

  function handleRemoveItem(localId: string) {
    setQueue((prev) => prev.filter((item) => item.localId !== localId))
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Upload Resumes
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Upload one or more PDF or DOCX resumes, review the structured
          candidate profile, and click <strong>Save Candidate</strong> when
          ready.
        </p>
      </div>

      <ResumeDropzone onFilesSelected={handleFilesSelected} />

      {queue.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-700">
              Uploaded Resumes ({queue.length})
            </h3>
          </div>

          {queue.map((item) => (
            <AnalyzedResumeCard
              key={item.localId}
              item={item}
              onSaveCandidate={(id) => void handleSaveCandidate(id)}
              onRemove={handleRemoveItem}
            />
          ))}
        </div>
      )}
    </div>
  )
}
