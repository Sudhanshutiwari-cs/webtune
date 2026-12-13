'use client'

import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

type PortalDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  size?: 'default' | 'wide'
  children: ReactNode
}

export function PortalDialog({
  open,
  onClose,
  title,
  subtitle,
  size = 'default',
  children,
}: PortalDialogProps) {
  const titleId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      dialog.returnValue = ''
      onClose()
    }

    dialog.addEventListener('close', handleClose)

    // Fallback for browsers without native `closedby="any"` support
    let pressedOutside = false
    const isOutside = (e: PointerEvent) => {
      const rect = dialog.getBoundingClientRect()
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
    }

    const handlePointerDown = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        pressedOutside = isOutside(e)
      }
    }

    const handlePointerUp = (e: PointerEvent) => {
      if (!('closedBy' in HTMLDialogElement.prototype) && pressedOutside && isOutside(e)) {
        dialog.close()
      }
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', handlePointerDown)
    dialog.addEventListener('pointerup', handlePointerUp)

    return () => {
      dialog.removeEventListener('close', handleClose)
      dialog.removeEventListener('pointerdown', handlePointerDown)
      dialog.removeEventListener('pointerup', handlePointerUp)
    }
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
      className={`portal-dialog ${size === 'wide' ? 'portal-dialog--wide ' : ''}rounded-2xl border border-violet-100 bg-white p-0 text-slate-900 shadow-[0_24px_60px_-15px_rgba(20,28,46,0.28)]`}
    >
      <div className="relative overflow-hidden border-b border-slate-100 bg-[#fbfbfe] px-6 py-5">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-gradient-to-br from-orange-200/50 via-fuchsia-200/40 to-sky-200/50 blur-2xl"
        />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <h1 id={titleId} className="text-xl font-bold tracking-tight text-[#141c2e]">
              {title}
            </h1>
            {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close dialog"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition-colors hover:border-blue-200 hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a5cf0]"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className="p-6">{children}</div>
    </dialog>
  )
}
