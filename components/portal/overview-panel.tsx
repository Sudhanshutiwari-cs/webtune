'use client'

import {
  ArrowRight,
  CheckCircle2,
  Clock,
  CreditCard,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react'
import {
  PAYMENT_STATUS_META,
  PAYMENT_TYPE_LABELS,
  ROLE_LABELS,
  TASK_STATUS_META,
  canAccessPayments,
  canApproveTask,
  canDisbursePayment,
  formatCurrency,
  getInitials,
  isInSupervisorScope,
} from '@/lib/portal-data'
import type { Employee, Payment, PortalTab, Role, Task } from '@/lib/portal-types'

type OverviewPanelProps = {
  currentUser: Employee
  employees: Employee[]
  tasks: Task[]
  payments: Payment[]
  onNavigateTab: (tab: PortalTab) => void
  onReviewTask: (taskId: string) => void
  onDisbursePayment: (paymentId: string) => void
}

const ROLE_SUMMARY: Record<Role, { headline: string; description: string }> = {
  admin: {
    headline: 'Organization-wide control across people, task approvals & payouts',
    description:
      'Manage employees, create tasks, review submitted deliverables before approving completion, and authorize all payment disbursements.',
  },
  supervisor: {
    headline: 'Team Head command center for team coordination & task assignment',
    description:
      'Oversee your direct reports, assign and reassign department tasks to team members, and monitor delivery progress.',
  },
  employee: {
    headline: 'Personal workspace for assigned tasks & earnings',
    description:
      'Go Online to start your daily shift timer, track task timers, upload files & links when submitting, and view your payouts.',
  },
}

const ROLE_MATRIX: Array<{
  role: Role
  title: string
  employeesRule: string
  tasksRule: string
  paymentsRule: string
}> = [
  {
    role: 'admin',
    title: 'Firm Owner (Admin)',
    employeesRule: 'Hire, assign team heads, issue creds & deactivate',
    tasksRule: 'Create, assign & approve via deliverable review',
    paymentsRule: 'Run payroll, review details & settle with UTR',
  },
  {
    role: 'supervisor',
    title: 'Supervisor (Team Head)',
    employeesRule: 'Manage direct reports & team availability',
    tasksRule: 'Assign tasks to team (Admin creates & approves)',
    paymentsRule: 'No payments access',
  },
  {
    role: 'employee',
    title: 'Employee',
    employeesRule: 'View teammate name & team name only',
    tasksRule: 'Online timer required, upload files/links & submit',
    paymentsRule: 'View earnings & submit claims',
  },
]

export function OverviewPanel({
  currentUser,
  employees,
  tasks,
  payments,
  onNavigateTab,
  onReviewTask,
  onDisbursePayment,
}: OverviewPanelProps) {
  const staffEmployees = employees.filter((e) => e.role !== 'admin')
  const scopedEmployees =
    currentUser.role === 'admin'
      ? staffEmployees
      : currentUser.role === 'supervisor'
        ? staffEmployees.filter((e) => isInSupervisorScope(currentUser, e))
        : staffEmployees.filter((e) => e.department === currentUser.department)

  const scopedTasks =
    currentUser.role === 'admin'
      ? tasks
      : currentUser.role === 'supervisor'
        ? tasks.filter((t) => {
            const assignee = employees.find((e) => e.id === t.assigneeId)
            return (
              t.department === currentUser.department ||
              (assignee ? assignee.supervisorId === currentUser.id : false)
            )
          })
        : tasks.filter((t) => t.assigneeId === currentUser.id)

  const hasPaymentsAccess = canAccessPayments(currentUser)

  const scopedPayments = !hasPaymentsAccess
    ? []
    : currentUser.role === 'admin'
      ? payments
      : payments.filter((p) => p.employeeId === currentUser.id)

  const activeTasksCount = scopedTasks.filter((t) => t.status !== 'completed').length
  const reviewTasks = scopedTasks.filter((t) => t.status === 'in_review')
  const completedTasks = scopedTasks.filter((t) => t.status === 'completed')
  const todoTasks = scopedTasks.filter((t) => t.status === 'todo')
  const paidTotal = scopedPayments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amount, 0)
  const pendingPayoutTotal = scopedPayments
    .filter((p) => p.status === 'pending' || p.status === 'supervisor_approved')
    .reduce((sum, p) => sum + p.amount, 0)

  const actionablePayments = hasPaymentsAccess
    ? scopedPayments.filter((p) => canDisbursePayment(currentUser, p))
    : []

  const kpis = [
    {
      label:
        currentUser.role === 'admin'
          ? 'Total Workforce'
          : currentUser.role === 'supervisor'
            ? 'My Team Members'
            : 'Department Peers',
      value: `${scopedEmployees.length}`,
      hint:
        currentUser.role === 'employee'
          ? `Teammates in ${currentUser.department}`
          : `${scopedEmployees.filter((e) => e.status === 'active').length} active right now`,
      Icon: Users,
      iconBg: 'from-[#ff9a8b] via-[#f472d0] to-[#c26cf5]',
      border: 'from-pink-200 via-violet-200 to-cyan-200',
      tab: 'employees' as PortalTab,
    },
    {
      label: currentUser.role === 'employee' ? 'My Open Tasks' : 'Active Team Tasks',
      value: `${activeTasksCount}`,
      hint: `${reviewTasks.length} awaiting Admin review`,
      Icon: Clock,
      iconBg: 'from-[#38a8f8] to-[#3ee0f5]',
      border: 'from-violet-200 via-cyan-300 to-sky-300',
      tab: 'tasks' as PortalTab,
    },
    ...(hasPaymentsAccess
      ? [
          {
            label: currentUser.role === 'employee' ? 'Pending Claims' : 'Pending Payouts',
            value: formatCurrency(pendingPayoutTotal),
            hint: `${scopedPayments.filter((p) => p.status !== 'paid' && p.status !== 'rejected').length} open items`,
            Icon: CreditCard,
            iconBg: 'from-[#e96bf2] to-[#8a5cf6]',
            border: 'from-violet-200 via-pink-200 to-violet-200',
            tab: 'payments' as PortalTab,
          },
          {
            label: currentUser.role === 'employee' ? 'My Disbursed Pay' : 'Disbursed (Dec)',
            value: formatCurrency(paidTotal),
            hint: `${scopedPayments.filter((p) => p.status === 'paid').length} settled records`,
            Icon: CheckCircle2,
            iconBg: 'from-blue-600 via-sky-500 to-cyan-400',
            border: 'from-sky-200 via-blue-200 to-violet-200',
            tab: 'payments' as PortalTab,
          },
        ]
      : [
          {
            label: 'Unstarted (To Do)',
            value: `${todoTasks.length}`,
            hint: 'Ready to assign to team',
            Icon: UserCheck,
            iconBg: 'from-[#e96bf2] to-[#8a5cf6]',
            border: 'from-violet-200 via-pink-200 to-violet-200',
            tab: 'tasks' as PortalTab,
          },
          {
            label: 'Completed Tasks',
            value: `${completedTasks.length}`,
            hint: `${reviewTasks.length} waiting on Admin review`,
            Icon: CheckCircle2,
            iconBg: 'from-blue-600 via-sky-500 to-cyan-400',
            border: 'from-sky-200 via-blue-200 to-violet-200',
            tab: 'tasks' as PortalTab,
          },
        ]),
  ]

  const meta = ROLE_SUMMARY[currentUser.role]

  return (
    <div className="space-y-8">
      {/* Dark showcase banner echoing Webtune's #0a0f24 dark section */}
      <section className="relative overflow-hidden rounded-3xl bg-[#0a0f24] p-7 text-white shadow-[0_20px_50px_-20px_rgba(10,15,36,0.5)] md:p-10">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -left-24 top-10 h-64 w-64 rounded-full bg-violet-600/40 blur-[90px]" />
          <div className="absolute -right-16 -top-16 h-72 w-72 rounded-full bg-gradient-to-bl from-orange-400/50 via-fuchsia-500/40 to-blue-600/40 blur-[90px]" />
        </div>

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-sky-300 backdrop-blur">
              <Sparkles className="size-3.5 text-fuchsia-300" />
              <span>
                Signed in as {currentUser.name} · {ROLE_LABELS[currentUser.role]}
              </span>
            </div>
            <h1 className="mt-4 text-balance text-2xl font-bold leading-tight tracking-[-0.03em] md:text-4xl">
              {meta.headline}
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 md:text-base">
              {meta.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('tasks')}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#45d9f5] to-[#25aef5] px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-400/25 transition-opacity hover:opacity-95"
            >
              Manage Tasks
              <ArrowRight className="size-4" />
            </button>
            {hasPaymentsAccess && (
              <button
                type="button"
                onClick={() => onNavigateTab('payments')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur transition-colors hover:bg-white/15"
              >
                View Payments
              </button>
            )}
          </div>
        </div>
      </section>

      {/* KPI cards styled after WhySection gradient-bordered cards */}
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, hint, Icon, iconBg, border, tab }) => (
          <li key={label} className={`rounded-2xl bg-gradient-to-br p-px ${border}`}>
            <button
              type="button"
              onClick={() => onNavigateTab(tab)}
              className="group flex h-full w-full items-start gap-4 rounded-[15px] bg-white/95 p-5 text-left transition-shadow hover:shadow-xl hover:shadow-violet-100"
            >
              <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md shadow-violet-200 ${iconBg}`}
              >
                <Icon className="size-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">
                  {label}
                </span>
                <span className="mt-1 block text-2xl font-bold tracking-tight text-[#141c2e]">
                  {value}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#0a5cf0]">
                  {hint}
                  <ArrowRight className="size-3 transition-transform group-hover:translate-x-0.5" />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Role-scoped Action Queue */}
        <section className="rounded-2xl border border-violet-100 bg-white/90 p-6 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)] backdrop-blur-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="h-0.5 w-8 rounded-full bg-gradient-to-r from-fuchsia-500 to-violet-500"
                />
                <p className="bg-gradient-to-r from-fuchsia-500 to-violet-500 bg-clip-text text-xs font-bold uppercase tracking-[0.18em] text-transparent">
                  Action Queue
                </p>
              </div>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-[#141c2e]">
                {currentUser.role === 'employee'
                  ? 'Your Priority Deliverables'
                  : 'Approvals & Reviews Waiting'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                onNavigateTab(
                  actionablePayments.length > 0 ? 'payments' : 'tasks',
                )
              }
              className="text-xs font-semibold text-[#0a5cf0] hover:underline"
            >
              Open full list
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {currentUser.role === 'admin' &&
              actionablePayments.slice(0, 3).map((payment) => {
                const emp = employees.find((e) => e.id === payment.employeeId)
                const statusMeta = PAYMENT_STATUS_META[payment.status]
                const canPay = canDisbursePayment(currentUser, payment)

                return (
                  <div
                    key={payment.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#fbfbfe] p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">
                          {payment.id}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          {PAYMENT_TYPE_LABELS[payment.type]}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-[#141c2e]">
                        {emp?.name ?? 'Unknown'} — {formatCurrency(payment.amount)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {payment.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {canPay && (
                        <button
                          type="button"
                          onClick={() => onDisbursePayment(payment.id)}
                          className="rounded-lg bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-sky-500/20 hover:opacity-95"
                        >
                          Process &amp; Pay
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}

            {reviewTasks.slice(0, 3).map((task) => {
              const assignee = employees.find((e) => e.id === task.assigneeId)
              const canSignOff = canApproveTask(currentUser, task, employees)
              return (
                <div
                  key={task.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-400">{task.id}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TASK_STATUS_META[task.status].badge}`}
                      >
                        {TASK_STATUS_META[task.status].label}
                      </span>
                      <span className="text-xs text-slate-500">{task.department}</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-[#141c2e]">
                      {task.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      Assignee: {assignee?.name ?? 'Unassigned'} · Due {task.dueDate}
                    </p>
                  </div>
                  {canSignOff ? (
                    <button
                      type="button"
                      onClick={() => onReviewTask(task.id)}
                      className="rounded-lg bg-[#0a5cf0] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#084fd0]"
                    >
                      Review &amp; Approve
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onNavigateTab('tasks')}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                    >
                      Open Task
                    </button>
                  )}
                </div>
              )
            })}

            {currentUser.role === 'employee' &&
              scopedTasks
                .filter((t) => t.status !== 'completed' && t.status !== 'in_review')
                .slice(0, 3)
                .map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#fbfbfe] p-4"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-400">{task.id}</span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TASK_STATUS_META[task.status].badge}`}
                        >
                          {TASK_STATUS_META[task.status].label}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-semibold text-[#141c2e]">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        Due {task.dueDate} · {task.loggedHours}/{task.estimatedHours}h logged
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTab('tasks')}
                      className="rounded-lg bg-[#0a5cf0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#084fd0]"
                    >
                      Update Progress
                    </button>
                  </div>
                ))}

            {actionablePayments.length === 0 &&
              reviewTasks.length === 0 &&
              (currentUser.role !== 'employee' ||
                scopedTasks.filter((t) => t.status !== 'completed').length === 0) && (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                  Everything in your queue is caught up.
                </div>
              )}
          </div>
        </section>

        {/* Role Permissions Summary */}
        <section className="rounded-2xl border border-violet-100 bg-white/90 p-6 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)] backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-0.5 w-8 rounded-full bg-gradient-to-r from-orange-400 to-fuchsia-500"
            />
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-xs font-bold uppercase tracking-[0.18em] text-transparent">
              Role Matrix
            </p>
          </div>
          <h2 className="mt-2 text-xl font-bold tracking-tight text-[#141c2e]">
            Access &amp; Approval Flow
          </h2>

          <div className="mt-5 space-y-3">
            {ROLE_MATRIX.map((row) => {
              const isCurrent = row.role === currentUser.role
              return (
                <div
                  key={row.role}
                  className={`rounded-xl border p-4 transition ${
                    isCurrent
                      ? 'border-blue-200 bg-blue-50/40 ring-1 ring-blue-100'
                      : 'border-slate-200/80 bg-[#fbfbfe]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-sm font-bold text-[#141c2e]">
                      {row.role === 'admin' ? (
                        <ShieldCheck className="size-4 text-[#0a5cf0]" />
                      ) : (
                        <UserCheck className="size-4 text-violet-600" />
                      )}
                      {row.title}
                    </span>
                    {isCurrent && (
                      <span className="rounded-full bg-[#0a5cf0] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Active
                      </span>
                    )}
                  </div>
                  <dl className="mt-2.5 grid gap-1.5 text-xs text-slate-600">
                    <div className="flex justify-between gap-2">
                      <dt className="font-semibold text-slate-500">Employees:</dt>
                      <dd className="text-right">{row.employeesRule}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="font-semibold text-slate-500">Tasks:</dt>
                      <dd className="text-right">{row.tasksRule}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="font-semibold text-slate-500">Payments:</dt>
                      <dd className="text-right">{row.paymentsRule}</dd>
                    </div>
                  </dl>
                </div>
              )
            })}
          </div>

          <div className="mt-4 flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-xs text-slate-600">
            <span
              className={`flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br text-[11px] font-bold text-white ${currentUser.avatarTone}`}
            >
              {getInitials(currentUser.name)}
            </span>
            <span>
              Tip: Switch roles at the top right anytime to verify{' '}
              <strong>Admin</strong>, <strong>Supervisor</strong>, and{' '}
              <strong>Employee</strong> permissions.
            </span>
          </div>
        </section>
      </div>
    </div>
  )
}
