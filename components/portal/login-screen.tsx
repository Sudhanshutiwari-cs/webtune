'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react'
import { Blob, RibbonTopRight } from '@/components/decorations'
import { INITIAL_PORTAL_STORE, getInitials } from '@/lib/portal-data'
import { authenticatePortalUser } from '@/lib/portal-auth'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { signInWithSupabase } from '@/lib/supabase/portal-api'
import type { Employee, PortalStore } from '@/lib/portal-types'

type PortalLoginScreenProps = {
  store: PortalStore
  onAuthenticated: (employee: Employee) => void
  onResetDemo?: () => void
}

const DEMO_QUICK_ACCOUNTS = [
  {
    id: 'emp-1',
    name: 'Aarav Kulkarni',
    email: 'aarav@webtunedigitals.com',
    password: 'Admin@2026',
    avatarTone: 'from-[#e96bf2] to-[#8a5cf6]',
    badge: 'Admin',
    summary: 'Full access: Employees, Credentials, Tasks & UTR Payouts',
  },
  {
    id: 'emp-2',
    name: 'Meera Nair',
    email: 'meera@webtunedigitals.com',
    password: 'Team@2026',
    avatarTone: 'from-[#ff9a8b] via-[#f472d0] to-[#c26cf5]',
    badge: 'Supervisor',
    summary: 'Team Head: Assign & monitor team tasks (No Payments)',
  },
  {
    id: 'emp-4',
    name: 'Ananya Verma',
    email: 'ananya@webtunedigitals.com',
    password: 'Work@2026',
    avatarTone: 'from-orange-400 via-pink-500 to-fuchsia-500',
    badge: 'Employee',
    summary: 'Work timer, deliverables, task submission & payout mode',
  },
] as const

export function PortalLoginScreen({
  store,
  onAuthenticated,
  onResetDemo,
}: PortalLoginScreenProps) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [showResetHelp, setShowResetHelp] = useState(false)
  const [showDemoAccounts, setShowDemoAccounts] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const emailInputRef = useRef<HTMLInputElement | null>(null)
  const passwordInputRef = useRef<HTMLInputElement | null>(null)

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage('')

    if (!email.trim()) {
      setErrorMessage('Enter your work email address.')
      emailInputRef.current?.focus()
      return
    }
    if (!password) {
      setErrorMessage('Enter your password.')
      passwordInputRef.current?.focus()
      return
    }

    setSubmitting(true)
    try {
      if (isSupabaseConfigured()) {
        const { employee } = await signInWithSupabase(email, password)
        onAuthenticated(employee)
        return
      }

      const result = authenticatePortalUser(store, email, password)
      if (!result.ok) {
        setErrorMessage(result.error)
        passwordInputRef.current?.focus()
        return
      }

      onAuthenticated(result.employee)
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to sign in. Please try again.',
      )
      passwordInputRef.current?.focus()
    } finally {
      setSubmitting(false)
    }
  }

  const fillAccount = (sample: (typeof DEMO_QUICK_ACCOUNTS)[number]) => {
    const emp = store.employees.find(
      (e) => e.email.toLowerCase() === sample.email.toLowerCase(),
    )
    const cred =
      (emp ? store.credentialsByEmployeeId[emp.id] : undefined) ??
      INITIAL_PORTAL_STORE.credentialsByEmployeeId[sample.id]
    setEmail(emp?.email ?? sample.email)
    setPassword(cred?.password ?? sample.password)
    setErrorMessage('')
    passwordInputRef.current?.focus()
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#fbfbfe]">
      <RibbonTopRight className="-right-24 top-12 w-[480px] opacity-45 md:w-[680px]" />
      <Blob className="-left-40 top-56 h-[380px] w-[380px] bg-gradient-to-b from-sky-200/50 via-violet-200/40 to-orange-200/50" />

      <header className="relative z-10 mx-auto flex max-w-[1200px] items-center justify-between px-4 py-5 sm:px-6">
        <Link href="/" aria-label="Webtune Digitals home" className="flex items-center gap-3">
          <Image
            src="/images/webtune-mark.png"
            alt="Webtune Digitals"
            width={82}
            height={52}
            priority
            className="h-11 w-auto"
          />
          <span aria-hidden className="hidden h-7 w-px bg-slate-200 sm:block" />
          <div className="hidden sm:block">
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-[11px] font-bold uppercase tracking-[0.2em] text-transparent">
              Operations Suite
            </p>
            <p className="text-sm font-semibold text-[#141c2e]">Team Portal Sign In</p>
          </div>
        </Link>

        <div className="flex items-center gap-2.5">
          {onResetDemo && (
            <button
              type="button"
              onClick={onResetDemo}
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
            >
              Restore Demo Data
            </button>
          )}
          <Link
            href="/"
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
          >
            Back to Website
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto grid max-w-[1200px] gap-8 px-4 pb-16 pt-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:pt-8">
        {/* Left column: Sign-in Card */}
        <section
          aria-labelledby="portal-login-heading"
          className="rounded-3xl border border-violet-100 bg-white/95 p-6 shadow-[0_20px_60px_-15px_rgba(15,23,42,0.12)] backdrop-blur-sm sm:p-8"
        >
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-violet-500 to-pink-400"
            />
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-xs font-bold uppercase tracking-[0.22em] text-transparent">
              Secure Workspace Access
            </p>
          </div>

          <h1
            id="portal-login-heading"
            className="mt-3 text-2xl font-bold tracking-[-0.03em] text-[#141c2e] sm:text-3xl"
          >
            Sign in to Webtune Portal
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Use your work email and the password provisioned by your Operations Admin.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate={false}>
            {errorMessage && (
              <div
                role="alert"
                aria-live="assertive"
                className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="mt-0.5 size-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="portal-field">
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Work Email <span aria-hidden="true">*</span>
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={emailInputRef}
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errorMessage) setErrorMessage('')
                  }}
                  placeholder="name@webtunedigitals.com"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                />
              </div>
              <p className="error-msg">Enter a valid work email address.</p>
            </div>

            <div className="portal-field">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
                  Password <span aria-hidden="true">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowResetHelp((v) => !v)}
                  aria-expanded={showResetHelp}
                  className="text-xs font-semibold text-[#0a5cf0] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={passwordInputRef}
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (errorMessage) setErrorMessage('')
                  }}
                  placeholder="Enter your portal password"
                  aria-describedby={showPassword ? 'login-password-vis-warn' : undefined}
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              <span id="login-password-vis-warn" className="visually-hidden">
                Warning: your password is visible on screen.
              </span>
              {showResetHelp && (
                <p className="mt-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900">
                  Credentials are issued by your Operations Admin. Ask an Admin to open{' '}
                  <strong>Employees -&gt; Credentials / Reset</strong> to generate a new temporary
                  password for your account.
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0a5cf0] px-6 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-colors hover:bg-[#084fd0] disabled:opacity-60"
            >
              <span>{submitting ? 'Signing in...' : 'Sign In to Portal'}</span>
              <ArrowRight className="size-4" />
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-[#0a5cf0]" />
              Role-scoped access for Admin, Supervisor &amp; Employee
            </span>
            <span className="font-medium text-slate-600">Currency: INR (₹)</span>
          </div>
        </section>

        {/* Right column: Portal Role Info + Demo Accounts Quick-Fill */}
        <aside className="space-y-5">
          <div className="rounded-3xl bg-[#0a0f24] p-6 text-white shadow-xl shadow-indigo-950/20 sm:p-7">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#45d9f5] to-[#25aef5] text-[#0a0f24]">
                <KeyRound className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-300">
                  Credential Provisioning
                </p>
                <h2 className="text-lg font-bold tracking-tight">
                  One Login Across Every Workflow
                </h2>
              </div>
            </div>

            <ul className="mt-5 space-y-3 text-xs leading-relaxed text-slate-300">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-cyan-400" />
                <span>
                  <strong className="text-white">Admin</strong> creates new team members with
                  generated login credentials, creates &amp; approves tasks, and settles INR payouts
                  with UTR numbers.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-cyan-400" />
                <span>
                  <strong className="text-white">Supervisor (Team Head)</strong> assigns and
                  monitors department tasks without billing or payout visibility.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-cyan-400" />
                <span>
                  <strong className="text-white">Employee</strong> clocks Online, tracks task
                  timers, uploads deliverables/links, and saves Bank or UPI payout details.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-violet-100 bg-white/95 p-6 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="size-4 text-[#0a5cf0]" />
                <h2 className="text-sm font-bold text-[#141c2e]">
                  Sample Team Credentials (Quick Fill)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoAccounts((v) => !v)}
                aria-expanded={showDemoAccounts}
                className="text-xs font-semibold text-slate-500 hover:text-[#0a5cf0]"
              >
                {showDemoAccounts ? 'Hide' : 'Show'}
              </button>
            </div>

            {showDemoAccounts && (
              <div className="mt-4 space-y-2.5">
                {DEMO_QUICK_ACCOUNTS.map((sample) => {
                  const emp = store.employees.find(
                    (e) => e.email.toLowerCase() === sample.email.toLowerCase(),
                  )
                  const cred = emp
                    ? store.credentialsByEmployeeId[emp.id]
                    : INITIAL_PORTAL_STORE.credentialsByEmployeeId[sample.id]
                  const displayName = emp?.name ?? sample.name
                  const displayEmail = emp?.email ?? sample.email
                  const displayPassword = cred?.password ?? sample.password
                  const displayTone = emp?.avatarTone ?? sample.avatarTone

                  return (
                    <div
                      key={sample.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-[#fbfbfe] px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-xs font-bold text-white ${displayTone}`}
                        >
                          {getInitials(displayName)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-xs font-bold text-[#141c2e]">{displayName}</p>
                            <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#0a5cf0]">
                              {sample.badge}
                            </span>
                          </div>
                          <p className="truncate text-[11px] font-medium text-slate-600">
                            {displayEmail} · <code className="font-mono">{displayPassword}</code>
                          </p>
                          <p className="truncate text-[11px] text-slate-400">{sample.summary}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => fillAccount(sample)}
                        className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0a5cf0] transition-colors hover:border-blue-300 hover:bg-blue-50"
                      >
                        Use Login
                      </button>
                    </div>
                  )
                })}

                <p className="flex items-center gap-1.5 pt-1 text-[11px] text-slate-500">
                  <Users className="size-3.5 shrink-0 text-violet-500" />
                  <span>
                    Any employee created by Admin in <strong>Employees</strong> can sign in above
                    using their newly generated email &amp; password.
                  </span>
                </p>
              </div>
            )}
          </div>
        </aside>
      </main>
    </div>
  )
}
