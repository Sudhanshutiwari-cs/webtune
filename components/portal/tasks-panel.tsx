'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Kanban,
  Link2,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Search,
  Send,
  Square,
  Table2,
  Timer,
  Trash2,
  UserCheck,
} from 'lucide-react'
import {
  DEPARTMENTS,
  TASK_PRIORITY_META,
  TASK_STATUS_META,
  canApproveTask,
  canAssignTask,
  canCreateTask,
  canDeleteTask,
  canEditTask,
  formatCurrency,
  formatDuration,
  getInitials,
  isInSupervisorScope,
} from '@/lib/portal-data'
import type {
  Department,
  Employee,
  Task,
  TaskAttachment,
  TaskLink,
  TaskPriority,
  TaskStatus,
  TaskTimeLog,
} from '@/lib/portal-types'
import { PortalDialog } from './portal-dialog'
import {
  TaskDeliverablesDialog,
  type DeliverablesDialogMode,
} from './task-deliverables-dialog'

type TasksPanelProps = {
  currentUser: Employee
  employees: Employee[]
  tasks: Task[]
  isOnline: boolean
  activeTaskId: string | null
  taskElapsedSeconds: number
  timeLogs: TaskTimeLog[]
  onGoOnline: () => void
  onStartTaskTimer: (taskId: string) => void
  onStopTaskTimer: () => void
  onSaveTask: (
    task: Omit<Task, 'id' | 'updatedAt' | 'createdById'>,
    existingId?: string,
  ) => void
  onSaveTaskDeliverables: (
    taskId: string,
    payload: {
      submissionNotes: string
      links: TaskLink[]
      attachments: TaskAttachment[]
    },
    submitForReview: boolean,
  ) => void
  onUpdateTaskStatus: (taskId: string, status: TaskStatus, triggerPayout?: boolean) => void
  onLogTaskHours: (taskId: string, hours: number) => void
  onDeleteTask: (taskId: string) => void
  initialReviewTaskId?: string | null
  onClearInitialReviewTask?: () => void
}

type TaskFormState = {
  title: string
  description: string
  department: Department
  assigneeId: string
  priority: TaskPriority
  status: TaskStatus
  dueDate: string
  estimatedHours: string
  loggedHours: string
  payoutBonus: string
}

const COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'completed']

export function TasksPanel({
  currentUser,
  employees,
  tasks,
  isOnline,
  activeTaskId,
  taskElapsedSeconds,
  timeLogs,
  onGoOnline,
  onStartTaskTimer,
  onStopTaskTimer,
  onSaveTask,
  onSaveTaskDeliverables,
  onUpdateTaskStatus,
  onLogTaskHours,
  onDeleteTask,
  initialReviewTaskId,
  onClearInitialReviewTask,
}: TasksPanelProps) {
  const [viewMode, setViewMode] = useState<'board' | 'table'>('board')
  const [query, setQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all')
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all')
  const [myTasksOnly, setMyTasksOnly] = useState(currentUser.role === 'employee')

  const [formOpen, setFormOpen] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [formState, setFormState] = useState<TaskFormState>({
    title: '',
    description: '',
    department: currentUser.department === 'Leadership' ? 'SEO & Content' : currentUser.department,
    assigneeId: employees.find((e) => e.role === 'employee')?.id ?? currentUser.id,
    priority: 'medium',
    status: 'todo',
    dueDate: '2026-12-20',
    estimatedHours: '8',
    loggedHours: '0',
    payoutBonus: '3500',
  })
  const [formError, setFormError] = useState('')

  const [hoursTarget, setHoursTarget] = useState<Task | null>(null)
  const [hoursInput, setHoursInput] = useState('0')

  const [deliverablesTarget, setDeliverablesTarget] = useState<{
    task: Task
    mode: DeliverablesDialogMode
  } | null>(null)

  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)

  useEffect(() => {
    if (!initialReviewTaskId) return
    const target = tasks.find((t) => t.id === initialReviewTaskId)
    if (target) {
      setDeliverablesTarget({ task: target, mode: 'view' })
    }
    onClearInitialReviewTask?.()
  }, [initialReviewTaskId, tasks, onClearInitialReviewTask])

  const assignableEmployees =
    currentUser.role === 'admin'
      ? employees.filter((e) => e.role !== 'admin')
      : employees.filter((e) => e.role !== 'admin' && isInSupervisorScope(currentUser, e))

  const visibleTasks = tasks.filter((task) => {
    const assignee = employees.find((e) => e.id === task.assigneeId)

    if (currentUser.role === 'employee') {
      if (myTasksOnly && task.assigneeId !== currentUser.id) return false
      if (!myTasksOnly && task.department !== currentUser.department && task.assigneeId !== currentUser.id) {
        return false
      }
    } else if (currentUser.role === 'supervisor') {
      const inScope =
        task.department === currentUser.department ||
        task.createdById === currentUser.id ||
        (assignee ? assignee.supervisorId === currentUser.id : false)
      if (!inScope) return false
    }

    if (statusFilter !== 'all' && task.status !== statusFilter) return false
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false

    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      task.title.toLowerCase().includes(q) ||
      task.description.toLowerCase().includes(q) ||
      task.id.toLowerCase().includes(q) ||
      (assignee?.name.toLowerCase().includes(q) ?? false)
    )
  })

  const openCreateModal = () => {
    const defaultAssignee =
      assignableEmployees.find((e) => e.role === 'employee') ??
      assignableEmployees[0] ??
      currentUser
    setEditingTask(null)
    setFormState({
      title: '',
      description: '',
      department:
        currentUser.department === 'Leadership'
          ? defaultAssignee.department
          : currentUser.department,
      assigneeId: defaultAssignee.id,
      priority: 'medium',
      status: 'todo',
      dueDate: '2026-12-21',
      estimatedHours: '10',
      loggedHours: '0',
      payoutBonus: '3500',
    })
    setFormError('')
    setFormOpen(true)
  }

  const openEditModal = (task: Task) => {
    setEditingTask(task)
    setFormState({
      title: task.title,
      description: task.description,
      department: task.department,
      assigneeId: task.assigneeId,
      priority: task.priority,
      status: task.status,
      dueDate: task.dueDate,
      estimatedHours: String(task.estimatedHours),
      loggedHours: String(task.loggedHours),
      payoutBonus: String(task.payoutBonus),
    })
    setFormError('')
    setFormOpen(true)
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!formState.title.trim()) {
      setFormError('Task title is required.')
      return
    }
    const est = Number(formState.estimatedHours)
    const logged = Number(formState.loggedHours)
    const bonus = Number(formState.payoutBonus)
    if (
      Number.isNaN(est) ||
      est < 0 ||
      Number.isNaN(logged) ||
      logged < 0 ||
      Number.isNaN(bonus) ||
      bonus < 0
    ) {
      setFormError('Hours and payout bonus must be valid non-negative numbers.')
      return
    }

    onSaveTask(
      {
        title: formState.title.trim(),
        description: formState.description.trim(),
        department: formState.department,
        assigneeId: formState.assigneeId,
        priority: formState.priority,
        status: formState.status,
        dueDate: formState.dueDate,
        estimatedHours: est,
        loggedHours: logged,
        payoutBonus: bonus,
      },
      editingTask?.id,
    )
    setFormOpen(false)
  }

  const handleHoursSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!hoursTarget) return
    const nextHours = Number(hoursInput)
    if (Number.isNaN(nextHours) || nextHours < 0) return
    onLogTaskHours(hoursTarget.id, nextHours)
    setHoursTarget(null)
  }

  const canCreate = canCreateTask(currentUser)
  const canDelete = canDeleteTask(currentUser)

  const renderTaskWorkflowActions = (
    task: Task,
    editable: boolean,
    approvable: boolean,
    compact = false,
  ) => {
    if (!editable || task.status === 'completed') return null

    const isAssignee = task.assigneeId === currentUser.id
    const isTimerRunningHere = activeTaskId === task.id
    const hasStoppedSession =
      timeLogs.some((l) => l.taskId === task.id && l.employeeId === task.assigneeId) ||
      task.loggedHours > 0

    if (task.status === 'in_review' && approvable) {
      return (
        <div className={compact ? 'inline-flex items-center gap-1.5' : 'mt-3 flex flex-wrap gap-1.5'}>
          <button
            type="button"
            onClick={() => setDeliverablesTarget({ task, mode: 'view' })}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0a5cf0] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#084fd0]"
          >
            <CheckCircle2 className="size-3" />
            Review &amp; Approve
          </button>
        </div>
      )
    }

    if (task.status === 'in_review') {
      return (
        <p
          className={
            compact
              ? 'text-xs font-semibold text-violet-700'
              : 'mt-3 rounded-lg bg-violet-50/70 px-2.5 py-1.5 text-center text-[11px] font-semibold text-violet-700'
          }
        >
          Awaiting Admin Review
        </p>
      )
    }

    if (!isAssignee || currentUser.role !== 'employee') {
      const showStart = isAssignee && task.status === 'todo'
      const showSubmit = isAssignee && task.status === 'in_progress'
      const showAssign = canAssignTask(currentUser, task, employees)
      if (!showStart && !showSubmit && !showAssign) return null

      return (
        <div className={compact ? 'inline-flex items-center gap-1.5' : 'mt-3 flex flex-wrap gap-1.5'}>
          {showStart && (
            <button
              type="button"
              onClick={() => onUpdateTaskStatus(task.id, 'in_progress')}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Play className="size-3 fill-current" />
              Start Work
            </button>
          )}
          {showSubmit && (
            <button
              type="button"
              onClick={() => setDeliverablesTarget({ task, mode: 'submit' })}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-violet-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-violet-700"
            >
              <Send className="size-3" />
              Submit for Review
            </button>
          )}
          {showAssign && (
            <button
              type="button"
              onClick={() => openEditModal(task)}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-100"
            >
              <UserCheck className="size-3.5" />
              Assign
            </button>
          )}
        </div>
      )
    }

    // Assignee workflow: Online required -> Start Timer -> Stop Timer -> Submit for Review
    const canSubmit = task.status === 'in_progress' && !isTimerRunningHere && hasStoppedSession

    return (
      <div className={compact ? 'inline-flex flex-wrap items-center justify-end gap-1.5' : 'mt-3 space-y-2'}>
        {!isOnline ? (
          <div className={compact ? 'inline-flex items-center gap-1.5' : 'flex items-center gap-1.5'}>
            <button
              type="button"
              disabled
              title="Turn status Online first to start task timer"
              className="inline-flex flex-1 cursor-not-allowed items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-400"
            >
              <Play className="size-3" />
              Start Timer
            </button>
            <button
              type="button"
              onClick={onGoOnline}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
            >
              Go Online
            </button>
          </div>
        ) : isTimerRunningHere ? (
          <div className={compact ? 'inline-flex items-center gap-1.5' : 'flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50/80 px-2.5 py-1.5'}>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold tabular-nums text-[#0a5cf0]">
              <Timer className="size-3.5 animate-pulse" />
              {formatDuration(taskElapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={onStopTaskTimer}
              className="inline-flex items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-100"
            >
              <Square className="size-3 fill-current" />
              Stop Timer
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onStartTaskTimer(task.id)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100"
          >
            <Play className="size-3 fill-current" />
            {task.status === 'todo' ? 'Start Work & Timer' : 'Start Task Timer'}
          </button>
        )}

        {task.status === 'in_progress' && (
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => setDeliverablesTarget({ task, mode: 'submit' })}
            className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
              canSubmit
                ? 'bg-violet-600 text-white shadow-xs hover:bg-violet-700'
                : 'cursor-not-allowed border border-slate-200 bg-slate-50 text-slate-400'
            }`}
          >
            <Send className="size-3" />
            {isTimerRunningHere
              ? 'Stop Timer to Submit'
              : !hasStoppedSession
                ? 'Run & Stop Timer First'
                : 'Submit for Review'}
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-sky-500 to-cyan-400"
            />
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-xs font-bold uppercase tracking-[0.22em] text-transparent">
              Task Management
            </p>
          </div>
          <h1
            id="tasks-table-heading"
            className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#141c2e] md:text-3xl"
          >
            Deliverables, Reviews &amp; Milestones
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {visibleTasks.length} visible tasks ·{' '}
            {visibleTasks.filter((t) => t.status === 'in_review').length} awaiting Admin review
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser.role === 'employee' && (
            <button
              type="button"
              onClick={() => setMyTasksOnly((v) => !v)}
              aria-pressed={myTasksOnly}
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                myTasksOnly
                  ? 'border-blue-200 bg-blue-50 text-[#0a5cf0]'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {myTasksOnly ? 'My Assigned Tasks' : 'Showing Dept Tasks'}
            </button>
          )}

          <div
            className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
            role="group"
            aria-label="Task view mode"
          >
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'board'
                  ? 'bg-[#0a5cf0] text-white'
                  : 'text-slate-600 hover:text-[#141c2e]'
              }`}
            >
              <Kanban className="size-3.5" />
              Board
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'table'
                  ? 'bg-[#0a5cf0] text-white'
                  : 'text-slate-600 hover:text-[#141c2e]'
              }`}
            >
              <Table2 className="size-3.5" />
              Table
            </button>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-colors hover:bg-[#084fd0]"
            >
              <Plus className="size-4" />
              New Task
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <search className="rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.15)] backdrop-blur-sm">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]"
        >
          <div className="relative">
            <label htmlFor="task-search" className="sr-only">
              Search tasks
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="task-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search task ID, title, or assignee..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="task-status-filter" className="sr-only">
              Filter by status
            </label>
            <select
              id="task-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TaskStatus)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All Statuses</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="in_review">In Review</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <div>
            <label htmlFor="task-priority-filter" className="sr-only">
              Filter by priority
            </label>
            <select
              id="task-priority-filter"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
        </form>
      </search>

      {/* Board View */}
      {viewMode === 'board' ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((colStatus) => {
            const colMeta = TASK_STATUS_META[colStatus]
            const colTasks = visibleTasks.filter((t) => t.status === colStatus)

            return (
              <section
                key={colStatus}
                aria-label={`${colMeta.label} column`}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-[#fbfbfe] p-4"
              >
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden
                      className={`h-2.5 w-6 rounded-full bg-gradient-to-r ${colMeta.columnAccent}`}
                    />
                    <h2 className="text-sm font-bold text-[#141c2e]">{colMeta.label}</h2>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-slate-600 shadow-xs">
                    {colTasks.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colTasks.map((task) => {
                    const assignee = employees.find((e) => e.id === task.assigneeId)
                    const priorityMeta = TASK_PRIORITY_META[task.priority]
                    const editable = canEditTask(currentUser, task, employees)
                    const approvable = canApproveTask(currentUser, task, employees)

                    return (
                      <article
                        key={task.id}
                        className="rounded-2xl border border-violet-100/80 bg-white p-4 shadow-[0_8px_24px_-14px_rgba(99,102,241,0.22)] transition-shadow hover:shadow-lg"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold text-slate-400">
                            {task.id}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${priorityMeta.badge}`}
                          >
                            {priorityMeta.label}
                          </span>
                        </div>

                        <h3 className="mt-2 text-sm font-bold leading-snug text-[#141c2e]">
                          {task.title}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                          {task.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="size-3.5 text-slate-400" />
                            {task.dueDate}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="size-3.5 text-sky-500" />
                            {task.loggedHours}/{task.estimatedHours}h
                            {(() => {
                              const tracked = timeLogs
                                .filter((l) => l.taskId === task.id)
                                .reduce((acc, l) => acc + l.durationSeconds, 0)
                              return tracked > 0 && task.loggedHours === 0
                                ? ` (+${formatDuration(tracked)})`
                                : ''
                            })()}
                          </span>
                        </div>

                        {task.payoutBonus > 0 && (
                          <div className="mt-2 inline-flex items-center rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                            +{formatCurrency(task.payoutBonus)} milestone payout
                          </div>
                        )}

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <div className="flex flex-wrap items-center gap-2 text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="size-3 text-slate-400" />
                              {task.attachments?.length ?? 0}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Link2 className="size-3 text-slate-400" />
                              {task.links?.length ?? 0}
                            </span>
                            {task.submissionNotes && (
                              <span className="inline-flex items-center gap-1 text-violet-600">
                                <FileText className="size-3" />
                                Notes
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setDeliverablesTarget({
                                task,
                                mode:
                                  task.assigneeId === currentUser.id &&
                                  (task.status === 'todo' || task.status === 'in_progress')
                                    ? 'edit'
                                    : 'view',
                              })
                            }
                            className="font-semibold text-[#0a5cf0] hover:underline"
                          >
                            {task.assigneeId === currentUser.id &&
                            (task.status === 'todo' || task.status === 'in_progress')
                              ? 'Files & Links'
                              : 'Review Deliverables'}
                          </button>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[10px] font-bold text-white ${assignee?.avatarTone ?? 'from-sky-400 to-blue-600'}`}
                            >
                              {getInitials(assignee?.name ?? 'UN')}
                            </span>
                            <span className="truncate text-xs font-medium text-slate-700">
                              {assignee?.name ?? 'Unassigned'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {editable &&
                              (currentUser.role !== 'supervisor' ||
                                task.assigneeId === currentUser.id) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (currentUser.role === 'employee') {
                                      setHoursTarget(task)
                                      setHoursInput(String(task.loggedHours))
                                    } else {
                                      openEditModal(task)
                                    }
                                  }}
                                  aria-label={
                                    currentUser.role === 'supervisor'
                                      ? `Assign ${task.title}`
                                      : `Edit or log hours for ${task.title}`
                                  }
                                  className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-blue-200 hover:text-[#0a5cf0]"
                                >
                                  <Pencil className="size-3.5" />
                                </button>
                              )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(task)}
                                aria-label={`Delete ${task.title}`}
                                className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-600"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Contextual Workflow Actions */}
                        {renderTaskWorkflowActions(task, editable, approvable, false)}
                      </article>
                    )
                  })}

                  {colTasks.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-white/60 px-3 py-6 text-center text-xs text-slate-400">
                      No tasks here
                    </div>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-hidden rounded-2xl border border-violet-100 bg-white/95 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)]">
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="tasks-table-heading"
            className="responsive-table-wrapper max-h-[620px]"
          >
            <table>
              <caption className="sr-only">
                Task deliverables with assignee, priority, hours logged, milestone bonus, and status
              </caption>
              <thead>
                <tr className="border-b border-slate-200 bg-[#fbfbfe] text-left text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-5 py-3.5">
                    Task
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Assignee
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Priority
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Hours &amp; Bonus
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="border-b border-slate-200 bg-[#fbfbfe] px-5 py-3.5 text-right"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {visibleTasks.map((task) => {
                  const assignee = employees.find((e) => e.id === task.assigneeId)
                  const priorityMeta = TASK_PRIORITY_META[task.priority]
                  const statusMeta = TASK_STATUS_META[task.status]
                  const editable = canEditTask(currentUser, task, employees)
                  const approvable = canApproveTask(currentUser, task, employees)

                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70">
                      <th scope="row" className="bg-white px-5 py-4 text-left font-normal">
                        <span className="text-xs font-bold text-slate-400">{task.id}</span>
                        <p className="font-semibold text-[#141c2e]">{task.title}</p>
                        <p className="text-xs text-slate-500">
                          {task.department} · Due {task.dueDate}
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setDeliverablesTarget({
                              task,
                              mode:
                                task.assigneeId === currentUser.id &&
                                (task.status === 'todo' || task.status === 'in_progress')
                                  ? 'edit'
                                  : 'view',
                            })
                          }
                          className="mt-1 inline-flex items-center gap-2 text-[11px] font-semibold text-[#0a5cf0] hover:underline"
                        >
                          <Paperclip className="size-3" />
                          {task.attachments?.length ?? 0} files · {task.links?.length ?? 0} links
                        </button>
                      </th>
                      <td data-label="Assignee" className="px-4 py-4">
                        <span className="font-medium text-slate-700">
                          {assignee?.name ?? 'Unassigned'}
                        </span>
                      </td>
                      <td data-label="Priority" className="px-4 py-4">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${priorityMeta.badge}`}
                        >
                          {priorityMeta.label}
                        </span>
                      </td>
                      <td data-label="Hours & Bonus" className="px-4 py-4">
                        <p className="font-medium text-slate-700">
                          {task.loggedHours}/{task.estimatedHours}h
                        </p>
                        {task.payoutBonus > 0 && (
                          <p className="text-xs font-semibold text-emerald-600">
                            +{formatCurrency(task.payoutBonus)} bonus
                          </p>
                        )}
                      </td>
                      <td data-label="Status" className="px-4 py-4">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td data-label="Actions" className="px-4 py-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {renderTaskWorkflowActions(task, editable, approvable, true)}
                          {editable &&
                            (currentUser.role !== 'supervisor' ||
                              task.assigneeId === currentUser.id) && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (currentUser.role === 'employee') {
                                    setHoursTarget(task)
                                    setHoursInput(String(task.loggedHours))
                                  } else {
                                    openEditModal(task)
                                  }
                                }}
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                              >
                                {currentUser.role === 'employee'
                                  ? 'Log Hours'
                                  : currentUser.role === 'supervisor'
                                    ? 'Assign'
                                    : 'Edit'}
                              </button>
                            )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(task)}
                              aria-label={`Delete ${task.title}`}
                              className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:border-rose-200 hover:text-rose-600"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {visibleTasks.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                      No tasks matched your filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit / Assign Task Dialog */}
      {(() => {
        const isSupervisorAssign = editingTask !== null && currentUser.role === 'supervisor'
        return (
          <PortalDialog
            open={formOpen}
            onClose={() => setFormOpen(false)}
            title={
              isSupervisorAssign
                ? `Assign Task — ${editingTask.id}`
                : editingTask
                  ? `Edit ${editingTask.id}`
                  : 'Create New Task'
            }
            subtitle={
              isSupervisorAssign
                ? 'Assign or reassign this task to a member of your team.'
                : 'Set deliverable scope, assignee, due date, and optional milestone payout.'
            }
          >
            <form onSubmit={handleSubmit} className="space-y-4">
              {formError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {formError}
                </div>
              )}

              <div className="portal-field">
                <label htmlFor="task-form-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Task Title <span aria-hidden="true">*</span>
                </label>
                <input
                  id="task-form-title"
                  type="text"
                  required
                  disabled={isSupervisorAssign}
                  value={formState.title}
                  onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                  placeholder="e.g. Landing Page Speed Audit"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
                />
                <p className="error-msg">Task title is required.</p>
              </div>

              <div>
                <label htmlFor="task-form-desc" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Deliverable Brief
                </label>
                <textarea
                  id="task-form-desc"
                  rows={3}
                  disabled={isSupervisorAssign}
                  value={formState.description}
                  onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                  placeholder="Outline key acceptance criteria..."
                  className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="task-form-assignee" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Assignee
                  </label>
                  <select
                    id="task-form-assignee"
                    value={formState.assigneeId}
                    onChange={(e) => setFormState((s) => ({ ...s, assigneeId: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                  >
                    {assignableEmployees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.department})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="task-form-dept" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Department
                  </label>
                  <select
                    id="task-form-dept"
                    disabled={isSupervisorAssign}
                    value={formState.department}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, department: e.target.value as Department }))
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="task-form-priority" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Priority
                  </label>
                  <select
                    id="task-form-priority"
                    value={formState.priority}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, priority: e.target.value as TaskPriority }))
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-form-status" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Status
                  </label>
                  <select
                    id="task-form-status"
                    disabled={isSupervisorAssign}
                    value={formState.status}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, status: e.target.value as TaskStatus }))
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="in_review">In Review</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="task-form-due" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Due Date
                  </label>
                  <input
                    id="task-form-due"
                    type="date"
                    value={formState.dueDate}
                    onChange={(e) => setFormState((s) => ({ ...s, dueDate: e.target.value }))}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                </div>
              </div>

              {!isSupervisorAssign && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="task-form-est" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Est. Hours
                    </label>
                    <input
                      id="task-form-est"
                      type="number"
                      min={0}
                      step={0.5}
                      value={formState.estimatedHours}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, estimatedHours: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                    />
                  </div>
                  <div>
                    <label htmlFor="task-form-logged" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Logged Hours
                    </label>
                    <input
                      id="task-form-logged"
                      type="number"
                      min={0}
                      step={0.5}
                      value={formState.loggedHours}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, loggedHours: e.target.value }))
                      }
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                    />
                  </div>
                  <div>
                    <label htmlFor="task-form-bonus" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Milestone Bonus (₹)
                    </label>
                    <input
                      id="task-form-bonus"
                      type="number"
                      min={0}
                      step={250}
                      value={formState.payoutBonus}
                      onChange={(e) => setFormState((s) => ({ ...s, payoutBonus: e.target.value }))}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
                >
                  {isSupervisorAssign
                    ? 'Save Assignment'
                    : editingTask
                      ? 'Save Task'
                      : 'Create Task'}
                </button>
              </div>
            </form>
          </PortalDialog>
        )
      })()}

      {/* Employee Quick Hour Log Dialog */}
      <PortalDialog
        open={hoursTarget !== null}
        onClose={() => setHoursTarget(null)}
        title={hoursTarget ? `Log Hours — ${hoursTarget.id}` : 'Log Hours'}
        subtitle={hoursTarget?.title}
      >
        {hoursTarget && (
          <form onSubmit={handleHoursSubmit} className="space-y-4">
            <div>
              <label htmlFor="log-hours-input" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Total Hours Logged (Estimated: {hoursTarget.estimatedHours}h)
              </label>
              <input
                id="log-hours-input"
                type="number"
                min={0}
                step={0.5}
                autoFocus
                required
                value={hoursInput}
                onChange={(e) => setHoursInput(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setHoursTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0a5cf0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#084fd0]"
              >
                Save Hours
              </button>
            </div>
          </form>
        )}
      </PortalDialog>

      {/* Task Deliverables (Files, Links, Work Info) */}
      <TaskDeliverablesDialog
        open={deliverablesTarget !== null}
        mode={deliverablesTarget?.mode ?? 'view'}
        task={
          deliverablesTarget
            ? tasks.find((t) => t.id === deliverablesTarget.task.id) ?? deliverablesTarget.task
            : null
        }
        currentUser={currentUser}
        employees={employees}
        timeLogs={timeLogs}
        approvable={
          deliverablesTarget
            ? canApproveTask(currentUser, deliverablesTarget.task, employees)
            : false
        }
        onClose={() => setDeliverablesTarget(null)}
        onSave={onSaveTaskDeliverables}
        onApprove={(taskId, triggerPayout) =>
          onUpdateTaskStatus(taskId, 'completed', triggerPayout)
        }
        onRevise={(taskId) => onUpdateTaskStatus(taskId, 'in_progress')}
      />

      {/* Delete Task Confirmation */}
      <PortalDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete Task?"
        subtitle="Confirm removal of this deliverable."
      >
        {deleteTarget && (
          <div className="space-y-5">
            <p className="text-sm text-slate-600">
              Delete <strong className="text-[#141c2e]">{deleteTarget.title}</strong> ({deleteTarget.id})?
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteTask(deleteTarget.id)
                  setDeleteTarget(null)
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Delete Task
              </button>
            </div>
          </div>
        )}
      </PortalDialog>
    </div>
  )
}
