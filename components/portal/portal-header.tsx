'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef, type KeyboardEvent } from 'react'
import {
  Briefcase,
  CheckSquare,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { ROLE_LABELS, canAccessPayments, getInitials } from '@/lib/portal-data'
import type { Employee, PortalTab } from '@/lib/portal-types'

type PortalHeaderProps = {
  activeTab: PortalTab
  onTabChange: (tab: PortalTab) => void
  currentUser: Employee
  onOpenChangePassword: () => void
  onSignOut: () => void
  onResetDemo?: () => void
  badges: {
    employees: number
    tasks: number
    pendingPayments: number
  }
}

const TABS: Array<{ id: PortalTab; label: string; Icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { id: 'employees', label: 'Employees', Icon: Users },
  { id: 'tasks', label: 'Tasks', Icon: CheckSquare },
  { id: 'payments', label: 'Payments', Icon: CreditCard },
]

export function PortalHeader({
  activeTab,
  onTabChange,
  currentUser,
  onOpenChangePassword,
  onSignOut,
  onResetDemo,
  badges,
}: PortalHeaderProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])
  const visibleTabs = TABS.filter(
    (t) => t.id !== 'payments' || canAccessPayments(currentUser),
  )

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % visibleTabs.length
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + visibleTabs.length) % visibleTabs.length
    else if (e.key === 'Home') nextIndex = 0
    else if (e.key === 'End') nextIndex = visibleTabs.length - 1

    if (nextIndex !== null) {
      e.preventDefault()
      const nextTab = visibleTabs[nextIndex]
      onTabChange(nextTab.id)
      tabRefs.current[nextIndex]?.focus()
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 py-3.5">
          <div className="flex items-center gap-4">
            <Link href="/" aria-label="Webtune Digitals home" className="flex items-center gap-3">
              <Image
                src="/images/webtune-mark.png"
                alt="Webtune Digitals"
                width={76}
                height={48}
                priority
                className="h-10 w-auto"
              />
            </Link>
            <span aria-hidden className="hidden h-7 w-px bg-slate-200 sm:block" />
            <div className="hidden sm:block">
              <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-[11px] font-bold uppercase tracking-[0.2em] text-transparent">
                Operations Suite
              </p>
              <p className="text-sm font-semibold text-[#141c2e]">
                Team, Task &amp; Payment Hub
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 shadow-xs">
              <span
                className={`flex size-7 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white ${currentUser.avatarTone}`}
              >
                {getInitials(currentUser.name)}
              </span>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-[#141c2e]">{currentUser.name}</p>
                <p className="flex items-center gap-1 text-[11px] text-slate-500">
                  {currentUser.role === 'admin' ? (
                    <ShieldCheck className="size-3 text-[#0a5cf0]" />
                  ) : (
                    <Briefcase className="size-3 text-violet-500" />
                  )}
                  {ROLE_LABELS[currentUser.role]}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenChangePassword}
              title="Change your portal password"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
            >
              <KeyRound className="size-3.5" />
              <span className="hidden sm:inline">Password</span>
            </button>

            {onResetDemo && (
              <button
                type="button"
                onClick={onResetDemo}
                title="Reset sample data"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden md:inline">Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/60 px-3 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <LogOut className="size-3.5" />
              <span>Sign Out</span>
            </button>

            <Link
              href="/"
              className="inline-flex h-9 items-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
            >
              Site Home
            </Link>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-slate-100">
          <div
            role="tablist"
            aria-label="Management modules"
            className="flex flex-nowrap items-center gap-1 overflow-x-auto"
          >
            {visibleTabs.map((tab, idx) => {
              const selected = activeTab === tab.id
              const count =
                tab.id === 'employees'
                  ? badges.employees
                  : tab.id === 'tasks'
                    ? badges.tasks
                    : tab.id === 'payments'
                      ? badges.pendingPayments
                      : null

              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[idx] = el
                  }}
                  type="button"
                  role="tab"
                  id={`portal-tab-${tab.id}`}
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onTabChange(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`relative flex shrink-0 items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0a5cf0] ${
                    selected
                      ? 'text-[#0a5cf0]'
                      : 'text-slate-600 hover:text-[#141c2e]'
                  }`}
                >
                  <tab.Icon className="size-4" />
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                        selected
                          ? 'bg-blue-50 text-[#0a5cf0]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                  {selected && (
                    <span
                      aria-hidden
                      className="absolute inset-x-2 bottom-0 h-[3px] rounded-t-full bg-gradient-to-r from-[#0a5cf0] via-sky-500 to-cyan-400"
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </header>
  )
}
