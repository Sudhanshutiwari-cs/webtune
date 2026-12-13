'use client'

import { Clock, Play, Power, Square, Timer } from 'lucide-react'
import { formatDuration } from '@/lib/portal-data'
import type { Employee, PortalTab, Task } from '@/lib/portal-types'

type WorkTimerBarProps = {
  currentUser: Employee
  isOnline: boolean
  dailySeconds: number
  activeTask: Task | null
  taskElapsedSeconds: number
  activeTab: PortalTab
  onToggleOnline: () => void
  onStopTaskTimer: () => void
  onOpenTasks: () => void
}

export function WorkTimerBar({
  currentUser,
  isOnline,
  dailySeconds,
  activeTask,
  taskElapsedSeconds,
  activeTab,
  onToggleOnline,
  onStopTaskTimer,
  onOpenTasks,
}: WorkTimerBarProps) {
  return (
    <section
      aria-label="Work status and live timer"
      className="mb-6 rounded-2xl border border-violet-100 bg-white/95 px-5 py-4 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.16)] backdrop-blur-sm"
    >
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        {/* Online / Offline Switch + Daily Timer */}
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            role="switch"
            aria-checked={isOnline}
            onClick={onToggleOnline}
            className={`inline-flex items-center gap-2.5 rounded-xl border px-4 py-2 text-xs font-bold transition-all ${
              isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 shadow-xs hover:bg-emerald-100'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]'
            }`}
          >
            <span
              className={`size-2.5 rounded-full ${
                isOnline ? 'animate-pulse bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <Power className="size-3.5" />
            <span>{isOnline ? 'Online · Go Offline' : 'Offline · Go Online'}</span>
          </button>

          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-[#fbfbfe] px-3.5 py-2">
            <Clock className={`size-4 ${isOnline ? 'text-[#0a5cf0]' : 'text-slate-400'}`} />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                Daily Shift Timer ({currentUser.name.split(' ')[0]})
              </p>
              <p className="font-mono text-sm font-bold tabular-nums text-[#141c2e]">
                {formatDuration(dailySeconds)}
              </p>
            </div>
          </div>
        </div>

        {/* Active Task Timer or Contextual Guidance */}
        <div className="flex flex-wrap items-center gap-3">
          {activeTask ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2">
              <div className="flex items-center gap-2">
                <Timer className="size-4 animate-pulse text-[#0a5cf0]" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#0a5cf0]">
                    Task Timer Running · {activeTask.id}
                  </p>
                  <p className="max-w-[240px] truncate text-xs font-semibold text-[#141c2e]">
                    {activeTask.title}
                  </p>
                </div>
              </div>

              <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-[#141c2e] shadow-xs">
                {formatDuration(taskElapsedSeconds)}
              </span>

              <button
                type="button"
                onClick={onStopTaskTimer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700 transition-colors hover:bg-orange-100"
              >
                <Square className="size-3 fill-current" />
                Stop Timer
              </button>
            </div>
          ) : isOnline ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 font-medium text-emerald-700">
                <Play className="size-3 fill-current" />
                Online — start a task timer to work &amp; unlock task submission
              </span>
              {activeTab !== 'tasks' && (
                <button
                  type="button"
                  onClick={onOpenTasks}
                  className="rounded-xl bg-[#0a5cf0] px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/20 hover:bg-[#084fd0]"
                >
                  Open Tasks
                </button>
              )}
            </div>
          ) : (
            <p className="text-xs font-medium text-slate-500">
              Turn your status <strong className="text-[#141c2e]">Online</strong> to start your
              daily timer and work on tasks.
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
