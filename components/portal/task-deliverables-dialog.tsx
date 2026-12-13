'use client'

import { useEffect, useId, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react'
import {
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Link2,
  Paperclip,
  Plus,
  Send,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { formatCurrency, formatDuration, formatFileSize } from '@/lib/portal-data'
import type {
  Employee,
  Task,
  TaskAttachment,
  TaskLink,
  TaskTimeLog,
} from '@/lib/portal-types'
import { PortalDialog } from './portal-dialog'

export type DeliverablesDialogMode = 'edit' | 'submit' | 'view'

type TaskDeliverablesDialogProps = {
  open: boolean
  mode: DeliverablesDialogMode
  task: Task | null
  currentUser: Employee
  employees: Employee[]
  timeLogs: TaskTimeLog[]
  approvable: boolean
  onClose: () => void
  onSave: (
    taskId: string,
    payload: {
      submissionNotes: string
      links: TaskLink[]
      attachments: TaskAttachment[]
    },
    submitForReview: boolean,
  ) => void
  onApprove?: (taskId: string, triggerPayout: boolean) => void
  onRevise?: (taskId: string) => void
}

const MAX_INLINE_DATA_BYTES = 1.5 * 1024 * 1024

function readFileAsDataUrl(file: File): Promise<string | undefined> {
  if (file.size > MAX_INLINE_DATA_BYTES) {
    return Promise.resolve(undefined)
  }
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : undefined)
    reader.onerror = () => resolve(undefined)
    reader.readAsDataURL(file)
  })
}

export function TaskDeliverablesDialog({
  open,
  mode,
  task,
  currentUser,
  employees,
  timeLogs,
  approvable,
  onClose,
  onSave,
  onApprove,
  onRevise,
}: TaskDeliverablesDialogProps) {
  const fileInputId = useId()
  const [notes, setNotes] = useState('')
  const [links, setLinks] = useState<TaskLink[]>([])
  const [attachments, setAttachments] = useState<TaskAttachment[]>([])

  const [linkLabel, setLinkLabel] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isDragging, setIsDragging] = useState(false)

  useEffect(() => {
    if (!task || !open) return
    setNotes(task.submissionNotes ?? '')
    setLinks(task.links ?? [])
    setAttachments(task.attachments ?? [])
    setLinkLabel('')
    setLinkUrl('')
    setLinkError('')
    setSubmitError('')
  }, [task, open])

  if (!task) {
    return (
      <PortalDialog open={false} onClose={onClose} title="Task Deliverables">
        <div />
      </PortalDialog>
    )
  }

  const isReadOnly = mode === 'view'
  const taskLogs = timeLogs.filter((l) => l.taskId === task.id)
  const totalTrackedSeconds = taskLogs.reduce((sum, l) => sum + l.durationSeconds, 0)
  const assignee = employees.find((e) => e.id === task.assigneeId)

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const today = new Date().toISOString().slice(0, 10)
    const added: TaskAttachment[] = []

    for (const file of Array.from(fileList)) {
      const dataUrl = await readFileAsDataUrl(file)
      added.push({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        size: file.size,
        mimeType: file.type || 'application/octet-stream',
        dataUrl,
        uploadedAt: today,
        uploadedById: currentUser.id,
      })
    }

    setAttachments((prev) => [...prev, ...added])
    setSubmitError('')
  }

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault()
    setIsDragging(false)
    if (!isReadOnly) {
      void handleFilesSelected(e.dataTransfer.files)
    }
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    void handleFilesSelected(e.target.files)
    e.target.value = ''
  }

  const handleAddLink = () => {
    const rawUrl = linkUrl.trim()
    if (!rawUrl) {
      setLinkError('Enter a URL starting with https:// or http://.')
      return
    }
    try {
      const parsed = new URL(rawUrl)
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setLinkError('Only http:// and https:// links are allowed.')
        return
      }
    } catch {
      setLinkError('Please enter a valid URL (for example https://docs.google.com/...).')
      return
    }

    const label = linkLabel.trim() || new URL(rawUrl).hostname
    setLinks((prev) => [
      ...prev,
      {
        id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label,
        url: rawUrl,
      },
    ])
    setLinkLabel('')
    setLinkUrl('')
    setLinkError('')
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isReadOnly) return

    const trimmedNotes = notes.trim()
    if (mode === 'submit' && trimmedNotes.length < 10) {
      setSubmitError(
        'Please write proper work details (at least 10 characters) before submitting for review.',
      )
      return
    }

    // Auto-include an un-added valid URL if the user typed one and forgot to click Add Link
    let finalLinks = links
    if (linkUrl.trim()) {
      try {
        const parsed = new URL(linkUrl.trim())
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          finalLinks = [
            ...links,
            {
              id: `lnk-${Date.now()}`,
              label: linkLabel.trim() || parsed.hostname,
              url: linkUrl.trim(),
            },
          ]
        }
      } catch {
        setLinkError('Fix or clear the pending URL before submitting.')
        return
      }
    }

    onSave(
      task.id,
      {
        submissionNotes: trimmedNotes,
        links: finalLinks,
        attachments,
      },
      mode === 'submit',
    )
    onClose()
  }

  const title =
    mode === 'submit'
      ? `Submit Deliverable — ${task.id}`
      : mode === 'edit'
        ? `Work Files & Links — ${task.id}`
        : `Review Deliverables — ${task.id}`

  const subtitle = `${task.title} · Assigned to ${assignee?.name ?? 'Team Member'}`

  return (
    <PortalDialog open={open} onClose={onClose} title={title} subtitle={subtitle}>
      <form onSubmit={handleSubmit} className="space-y-5">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
          >
            {submitError}
          </div>
        )}

        {/* Tracked Time & Task Brief Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#fbfbfe] px-4 py-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-[#0a5cf0]" />
            <span>
              <strong className="text-[#141c2e]">{task.loggedHours}h</strong> logged
              {totalTrackedSeconds > 0
                ? ` (${taskLogs.length} timer session${taskLogs.length === 1 ? '' : 's'} · ${formatDuration(totalTrackedSeconds)})`
                : ''}
            </span>
          </div>
          {task.payoutBonus > 0 && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              +{formatCurrency(task.payoutBonus)} milestone payout
            </span>
          )}
        </div>

        {/* 1. Proper Work Information / Deliverable Notes */}
        <div className="portal-field">
          <label
            htmlFor="deliverable-notes"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Work Information &amp; Deliverable Summary{' '}
            {mode === 'submit' && <span aria-hidden="true">*</span>}
          </label>
          {!isReadOnly && (
            <p className="mb-1.5 text-xs text-slate-500">
              Document what was completed, QA results, and any handoff notes for your Team Head.
            </p>
          )}
          {isReadOnly ? (
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-700">
              {notes.trim() ? (
                <p className="whitespace-pre-wrap">{notes}</p>
              ) : (
                <p className="italic text-slate-400">No deliverable notes attached yet.</p>
              )}
            </div>
          ) : (
            <textarea
              id="deliverable-notes"
              rows={4}
              required={mode === 'submit'}
              minLength={mode === 'submit' ? 10 : undefined}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value)
                setSubmitError('')
              }}
              placeholder="Explain completed work, test verification, key metrics, or deployment details..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          )}
        </div>

        {/* 2. File Uploads */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Paperclip className="size-3.5 text-[#0a5cf0]" />
              Attached Files ({attachments.length})
            </span>
          </div>

          {!isReadOnly && (
            <label
              htmlFor={fileInputId}
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-5 text-center transition-colors ${
                isDragging
                  ? 'border-[#0a5cf0] bg-blue-50/60'
                  : 'border-slate-200 bg-[#fbfbfe] hover:border-blue-300 hover:bg-blue-50/20'
              }`}
            >
              <UploadCloud className="size-6 text-[#0a5cf0]" />
              <span className="mt-1.5 text-xs font-semibold text-[#141c2e]">
                Click to upload files or drag and drop
              </span>
              <span className="mt-0.5 text-[11px] text-slate-500">
                Screenshots, PDFs, CSVs, Docs, ZIPs (multiple files supported)
              </span>
              <input
                id={fileInputId}
                type="file"
                multiple
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          )}

          {attachments.length > 0 ? (
            <ul className="space-y-2">
              {attachments.map((file) => {
                const isImage = file.mimeType.startsWith('image/') && Boolean(file.dataUrl)
                return (
                  <li
                    key={file.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {isImage && file.dataUrl ? (
                        <img
                          src={file.dataUrl}
                          alt={file.name}
                          className="size-10 shrink-0 rounded-lg border border-slate-200 object-cover"
                        />
                      ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                          {file.mimeType.startsWith('image/') ? (
                            <ImageIcon className="size-4" />
                          ) : (
                            <FileText className="size-4" />
                          )}
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#141c2e]">
                          {file.name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatFileSize(file.size)} · Uploaded {file.uploadedAt}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {file.dataUrl && (
                        <a
                          href={file.dataUrl}
                          download={file.name}
                          aria-label={`Download ${file.name}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                        >
                          <Download className="size-3" />
                          Download
                        </a>
                      )}
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((a) => a.id !== file.id))
                          }
                          aria-label={`Remove ${file.name}`}
                          className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-600"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            isReadOnly && (
              <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-400">
                No files uploaded for this task.
              </p>
            )
          )}
        </div>

        {/* 3. Reference Links */}
        <div className="space-y-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Link2 className="size-3.5 text-violet-600" />
            Reference Links ({links.length})
          </span>

          {!isReadOnly && (
            <div className="rounded-xl border border-slate-200 bg-[#fbfbfe] p-3">
              <div className="grid gap-2.5 sm:grid-cols-[0.9fr_1.4fr_auto] sm:items-end">
                <div>
                  <label
                    htmlFor="link-label-input"
                    className="mb-1 block text-[11px] font-semibold text-slate-600"
                  >
                    Link Title
                  </label>
                  <input
                    id="link-label-input"
                    type="text"
                    value={linkLabel}
                    onChange={(e) => setLinkLabel(e.target.value)}
                    placeholder="e.g. Figma / PR / Sheet"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="link-url-input"
                    className="mb-1 block text-[11px] font-semibold text-slate-600"
                  >
                    URL (https://...)
                  </label>
                  <input
                    id="link-url-input"
                    type="url"
                    value={linkUrl}
                    onChange={(e) => {
                      setLinkUrl(e.target.value)
                      setLinkError('')
                    }}
                    placeholder="https://example.com/deliverable"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddLink}
                  className="inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[#141c2e] px-3 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="size-3.5" />
                  Add Link
                </button>
              </div>
              {linkError && (
                <p className="mt-1.5 text-xs font-medium text-rose-600">{linkError}</p>
              )}
            </div>
          )}

          {links.length > 0 ? (
            <ul className="space-y-1.5">
              {links.map((lnk) => (
                <li
                  key={lnk.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2"
                >
                  <a
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-w-0 items-center gap-2 text-xs font-semibold text-[#0a5cf0] hover:underline"
                  >
                    <ExternalLink className="size-3.5 shrink-0" />
                    <span className="truncate">{lnk.label}</span>
                    <span className="hidden truncate font-normal text-slate-400 sm:inline">
                      ({lnk.url})
                    </span>
                  </a>
                  {!isReadOnly && (
                    <button
                      type="button"
                      onClick={() => setLinks((prev) => prev.filter((l) => l.id !== lnk.id))}
                      aria-label={`Remove link ${lnk.label}`}
                      className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            isReadOnly && (
              <p className="rounded-xl border border-dashed border-slate-200 px-3.5 py-3 text-xs text-slate-400">
                No links attached to this task.
              </p>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isReadOnly ? 'Close' : 'Cancel'}
          </button>

          {!isReadOnly && mode === 'edit' && (
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
            >
              Save Files &amp; Notes
            </button>
          )}

          {!isReadOnly && mode === 'submit' && (
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0a5cf0] via-violet-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-violet-500/25 hover:opacity-95"
            >
              <Send className="size-4" />
              Submit Task for Review
            </button>
          )}

          {isReadOnly && approvable && task.status === 'in_review' && (
            <>
              {onRevise && (
                <button
                  type="button"
                  onClick={() => {
                    onRevise(task.id)
                    onClose()
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Request Revision
                </button>
              )}
              {onApprove && (
                <button
                  type="button"
                  onClick={() => {
                    onApprove(task.id, task.payoutBonus > 0)
                    onClose()
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
                >
                  <CheckCircle2 className="size-4" />
                  Approve{task.payoutBonus > 0 ? ' + Queue Payout' : ''}
                </button>
              )}
            </>
          )}
        </div>
      </form>
    </PortalDialog>
  )
}
