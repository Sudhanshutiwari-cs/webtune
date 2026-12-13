'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { validatePasswordStrength } from '@/lib/portal-auth'
import { PortalDialog } from './portal-dialog'

type ChangePasswordDialogProps = {
  open: boolean
  forced?: boolean
  userName: string
  userEmail: string
  currentExpectedPassword?: string
  onClose: () => void
  onSubmitNewPassword: (
    newPassword: string,
    currentPassword?: string,
  ) => Promise<void> | void
}

export function ChangePasswordDialog({
  open,
  forced = false,
  userName,
  userEmail,
  currentExpectedPassword,
  onClose,
  onSubmitNewPassword,
}: ChangePasswordDialogProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [showNew, setShowNew] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setCurrentPassword('')
      setNewPassword('')
      setShowNew(false)
      setError('')
      setSaving(false)
    }
  }, [open])

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')

    if (!forced && currentExpectedPassword && currentPassword !== currentExpectedPassword) {
      setError('Current password does not match.')
      return
    }

    const strengthError = validatePasswordStrength(newPassword)
    if (strengthError) {
      setError(strengthError)
      return
    }

    setSaving(true)
    try {
      await onSubmitNewPassword(newPassword, currentPassword || undefined)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <PortalDialog
      open={open}
      onClose={forced ? () => {} : onClose}
      title={forced ? 'Set Your Personal Password' : 'Update Portal Password'}
      subtitle={
        forced
          ? `Welcome ${userName}. Admin requires updating your temporary password before continuing.`
          : `Change sign-in password for ${userEmail}`
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
          >
            {error}
          </div>
        )}

        {!forced && (
          <div>
            <label
              htmlFor="chg-current-password"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Current Password <span aria-hidden="true">*</span>
            </label>
            <input
              id="chg-current-password"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          </div>
        )}

        <div>
          <label
            htmlFor="chg-new-password"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            New Password <span aria-hidden="true">*</span>
          </label>
          <p id="chg-password-rules" className="mb-2 text-[11px] text-slate-500">
            Minimum 8 characters with uppercase, lowercase, a number, and a special symbol.
          </p>
          <div className="relative">
            <input
              id="chg-new-password"
              name="newPassword"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              minLength={8}
              required
              aria-describedby="chg-password-rules"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-11 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
            <button
              type="button"
              onClick={() => setShowNew((v) => !v)}
              aria-pressed={showNew}
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
              className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
            >
              {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          {!forced && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0] disabled:opacity-60"
          >
            {forced ? <ShieldCheck className="size-4" /> : <KeyRound className="size-4" />}
            {saving
              ? 'Updating...'
              : forced
                ? 'Save Password & Enter Portal'
                : 'Update Password'}
          </button>
        </div>
      </form>
    </PortalDialog>
  )
}
