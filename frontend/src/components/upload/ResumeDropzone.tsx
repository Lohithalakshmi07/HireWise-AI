import { FileUp } from 'lucide-react'
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react'

interface ResumeDropzoneProps {
  onFilesSelected: (files: File[]) => void
}

export function ResumeDropzone({ onFilesSelected }: ResumeDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(true)
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsDragging(false)
    const dropped = Array.from(event.dataTransfer.files)
    if (dropped.length > 0) {
      onFilesSelected(dropped)
    }
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files ? Array.from(event.target.files) : []
    if (selected.length > 0) {
      onFilesSelected(selected)
    }
    event.target.value = ''
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          inputRef.current?.click()
        }
      }}
      className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition sm:p-10 ${
        isDragging
          ? 'border-blue-500 bg-blue-50/70'
          : 'border-slate-300 bg-white hover:border-blue-400 hover:bg-slate-50/70'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx"
        multiple
        onChange={handleInputChange}
        className="hidden"
      />

      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <FileUp className="h-6 w-6" />
      </div>

      <h3 className="mt-4 text-base font-semibold text-slate-900">
        Drag &amp; drop PDF or DOCX resumes here
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        or <span className="font-semibold text-blue-600">browse files</span>{' '}
        from your computer (multiple files supported, max 5 MB each)
      </p>
      <p className="mt-2 text-xs text-slate-400">
        Resumes are analyzed by Gemini for your review and are not saved until
        you click Save Candidate.
      </p>
    </div>
  )
}
