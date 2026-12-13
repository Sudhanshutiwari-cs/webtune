'use client'

import { useState, type FormEvent } from 'react'
import {
  Building2,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react'
import {
  generateTemporaryPassword,
  normalizeEmail,
  validatePasswordStrength,
} from '@/lib/portal-auth'
import { downloadCredentialsPdf } from '@/lib/portal-pdf'
import {
  AVATAR_TONES,
  DEPARTMENTS,
  EMPLOYEE_STATUS_META,
  INITIAL_PORTAL_STORE,
  ROLE_LABELS,
  canCreateOrDeleteEmployees,
  canEditEmployee,
  formatCurrency,
  getInitials,
  isInSupervisorScope,
} from '@/lib/portal-data'
import type {
  Department,
  Employee,
  EmployeeCredential,
  EmployeeCredentialInput,
  EmployeeStatus,
  Role,
  Task,
  WorkPresence,
} from '@/lib/portal-types'
import { PortalDialog } from './portal-dialog'

type EmployeesPanelProps = {
  currentUser: Employee
  employees: Employee[]
  tasks: Task[]
  presenceByEmployee: Record<string, WorkPresence>
  credentialsByEmployeeId: Record<string, EmployeeCredential>
  onSaveEmployee: (
    employee: Omit<Employee, 'id' | 'avatarTone'>,
    existingId?: string,
    credentialInput?: EmployeeCredentialInput,
  ) => Promise<boolean> | boolean
  onResetEmployeePassword: (
    employeeId: string,
    credentialInput: EmployeeCredentialInput,
  ) => Promise<boolean> | boolean
  onDeleteEmployee: (employeeId: string) => Promise<void> | void
}

type EmployeeFormState = {
  name: string
  email: string
  role: Role
  title: string
  department: Department
  supervisorId: string
  status: EmployeeStatus
  monthlySalary: string
  hourlyRate: string
  joinedAt: string
  location: string
  initialPassword: string
  mustChangePassword: boolean
}

type IssuedCredentialNotice = {
  employeeId?: string
  name: string
  email: string
  role: Role
  department: Department
  password: string
  mustChangePassword: boolean
  isNew: boolean
}

function toFormState(emp?: Employee, defaultSupervisorId = ''): EmployeeFormState {
  if (!emp) {
    return {
      name: '',
      email: '',
      role: 'employee',
      title: '',
      department: 'SEO & Content',
      supervisorId: defaultSupervisorId,
      status: 'active',
      monthlySalary: '65000',
      hourlyRate: '550',
      joinedAt: '2026-12-13',
      location: 'Remote, IN',
      initialPassword: generateTemporaryPassword(),
      mustChangePassword: false,
    }
  }
  return {
    name: emp.name,
    email: emp.email,
    role: emp.role,
    title: emp.title,
    department: emp.department,
    supervisorId: emp.supervisorId ?? '',
    status: emp.status,
    monthlySalary: String(emp.monthlySalary),
    hourlyRate: String(emp.hourlyRate),
    joinedAt: emp.joinedAt,
    location: emp.location,
    initialPassword: '',
    mustChangePassword: false,
  }
}

export function EmployeesPanel({
  currentUser,
  employees,
  tasks,
  presenceByEmployee,
  credentialsByEmployeeId,
  onSaveEmployee,
  onResetEmployeePassword,
  onDeleteEmployee,
}: EmployeesPanelProps) {
  const [query, setQuery] = useState('')
  const [deptFilter, setDeptFilter] = useState<'all' | Department>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | EmployeeStatus>('all')
  const [teamOnly, setTeamOnly] = useState(currentUser.role === 'supervisor')

  const [formOpen, setFormOpen] = useState(false)
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null)
  const [formState, setFormState] = useState<EmployeeFormState>(() => toFormState())
  const [showInitialPassword, setShowInitialPassword] = useState(true)
  const [formError, setFormError] = useState('')
  const [savingForm, setSavingForm] = useState(false)

  const [issuedCreds, setIssuedCreds] = useState<IssuedCredentialNotice | null>(null)
  const [showNoticePassword, setShowNoticePassword] = useState(true)
  const [resetPasswordDraft, setResetPasswordDraft] = useState('')
  const [resetMustChange, setResetMustChange] = useState(false)
  const [resetError, setResetError] = useState('')
  const [resettingPassword, setResettingPassword] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [credSheetOpen, setCredSheetOpen] = useState(false)
  const [showSheetPasswords, setShowSheetPasswords] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<Employee | null>(null)

  const supervisors = employees.filter(
    (e) => e.role === 'supervisor' || e.role === 'admin',
  )
  const defaultSupervisorId =
    employees.find((e) => e.role === 'supervisor')?.id ?? supervisors[0]?.id ?? ''

  const isAdmin = canCreateOrDeleteEmployees(currentUser)
  const isEmployeeRole = currentUser.role === 'employee'
  const staffEmployees = employees.filter((e) => e.role !== 'admin')
  const teamMembers = staffEmployees.filter((e) => e.department === currentUser.department)

  const filtered = staffEmployees.filter((emp) => {
    if (isEmployeeRole) {
      if (emp.department !== currentUser.department) return false
      const q = query.trim().toLowerCase()
      if (!q) return true
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.department.toLowerCase().includes(q)
      )
    }
    if (teamOnly && currentUser.role === 'supervisor' && !isInSupervisorScope(currentUser, emp)) {
      return false
    }
    if (deptFilter !== 'all' && emp.department !== deptFilter) return false
    if (statusFilter !== 'all' && emp.status !== statusFilter) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      emp.name.toLowerCase().includes(q) ||
      emp.email.toLowerCase().includes(q) ||
      emp.title.toLowerCase().includes(q) ||
      emp.department.toLowerCase().includes(q)
    )
  })

  const openCreateModal = () => {
    setEditingEmployee(null)
    setFormState(toFormState(undefined, defaultSupervisorId))
    setShowInitialPassword(true)
    setFormError('')
    setFormOpen(true)
  }

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp)
    setFormState(toFormState(emp))
    setFormError('')
    setFormOpen(true)
  }

  const openCredentialsModal = (emp: Employee) => {
    const existingCred = credentialsByEmployeeId[emp.id]
    setIssuedCreds({
      employeeId: emp.id,
      name: emp.name,
      email: emp.email,
      role: emp.role,
      department: emp.department,
      password: existingCred?.password ?? '',
      mustChangePassword: existingCred?.mustChangePassword ?? emp.mustChangePassword ?? false,
      isNew: false,
    })
    setResetPasswordDraft('')
    setResetMustChange(false)
    setResetError('')
    setShowNoticePassword(true)
    setCopiedKey(null)
  }

  const copyText = async (labelKey: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(labelKey)
      window.setTimeout(() => setCopiedKey((prev) => (prev === labelKey ? null : prev)), 2000)
    } catch {
      // Clipboard fallback unavailable
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!formState.name.trim() || !formState.email.trim() || !formState.title.trim()) {
      setFormError('Please fill in name, work email, and job title.')
      return
    }

    const normalizedEmail = normalizeEmail(formState.email)
    const duplicateEmail = employees.some(
      (emp) => normalizeEmail(emp.email) === normalizedEmail && emp.id !== editingEmployee?.id,
    )
    if (duplicateEmail) {
      setFormError('Another employee already uses this work email address.')
      return
    }

    const salary = Number(formState.monthlySalary)
    const hourly = Number(formState.hourlyRate)
    if (Number.isNaN(salary) || salary < 0 || Number.isNaN(hourly) || hourly < 0) {
      setFormError('Compensation values must be valid non-negative numbers.')
      return
    }

    if (!editingEmployee) {
      const passwordProblem = validatePasswordStrength(formState.initialPassword)
      if (passwordProblem) {
        setFormError(passwordProblem)
        return
      }
    }

    const payload: Omit<Employee, 'id' | 'avatarTone'> = {
      name: formState.name.trim(),
      email: normalizedEmail,
      role: formState.role,
      title: formState.title.trim(),
      department: formState.department,
      supervisorId: formState.supervisorId || null,
      status: formState.status,
      monthlySalary: salary,
      hourlyRate: hourly,
      joinedAt: formState.joinedAt,
      location: formState.location.trim() || 'Remote',
    }

    setSavingForm(true)
    const ok = await onSaveEmployee(
      payload,
      editingEmployee?.id,
      editingEmployee
        ? undefined
        : {
            password: formState.initialPassword,
            mustChangePassword: formState.mustChangePassword,
          },
    )
    setSavingForm(false)

    if (!ok) {
      setFormError('Unable to save employee. Check the error notification and try again.')
      return
    }

    setFormOpen(false)

    if (!editingEmployee) {
      setIssuedCreds({
        name: payload.name,
        email: payload.email,
        role: payload.role,
        department: payload.department,
        password: formState.initialPassword,
        mustChangePassword: formState.mustChangePassword,
        isNew: true,
      })
      setResetPasswordDraft('')
      setResetMustChange(false)
      setResetError('')
      setShowNoticePassword(true)
      setCopiedKey(null)
    }
  }

  const isSelfLimitedEdit =
    editingEmployee !== null &&
    currentUser.role !== 'admin' &&
    editingEmployee.id === currentUser.id

  const activeCount = staffEmployees.filter((e) => e.status === 'active').length
  const teamHeadsCount = staffEmployees.filter((e) => e.role === 'supervisor').length
  const myTeamCount = staffEmployees.filter((e) => e.supervisorId === currentUser.id).length

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-violet-500 to-pink-400"
            />
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-xs font-bold uppercase tracking-[0.22em] text-transparent">
              {isEmployeeRole ? 'Team Roster' : 'Employee Management'}
            </p>
          </div>
          <h1
            id="employee-table-heading"
            className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#141c2e] md:text-3xl"
          >
            {isEmployeeRole ? 'Your Teammates' : 'Team Directory & Reporting Lines'}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isEmployeeRole
              ? `${teamMembers.length} ${teamMembers.length === 1 ? 'teammate' : 'teammates'} in ${currentUser.department} · Teammate name and team name only`
              : `${activeCount} active members · ${teamHeadsCount} team heads${currentUser.role === 'supervisor' ? ` · ${myTeamCount} direct reports` : ''}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser.role === 'supervisor' && (
            <button
              type="button"
              onClick={() => setTeamOnly((v) => !v)}
              aria-pressed={teamOnly}
              className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                teamOnly
                  ? 'border-violet-300 bg-violet-50 text-violet-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-200'
              }`}
            >
              <Users className="size-4" />
              {teamOnly ? 'Showing My Team' : 'Show My Team Only'}
            </button>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setShowSheetPasswords(false)
                  setCopiedKey(null)
                  setCredSheetOpen(true)
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-violet-700 shadow-xs transition-colors hover:border-violet-300 hover:bg-violet-50"
              >
                <FileSpreadsheet className="size-4" />
                Cred Sheet
              </button>

              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-colors hover:bg-[#084fd0]"
              >
                <UserPlus className="size-4" />
                Add Employee
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filter / Search bar */}
      <search className="rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.15)] backdrop-blur-sm">
        <form
          onSubmit={(e) => e.preventDefault()}
          className={isEmployeeRole ? 'grid gap-3' : 'grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]'}
        >
          <div className="relative">
            <label htmlFor="emp-search" className="sr-only">
              Search teammates
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="emp-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isEmployeeRole
                  ? 'Search teammates by name...'
                  : 'Search by name, title, email, or team...'
              }
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {!isEmployeeRole && (
            <>
              <div>
                <label htmlFor="emp-dept-filter" className="sr-only">
                  Filter by department
                </label>
                <select
                  id="emp-dept-filter"
                  value={deptFilter}
                  onChange={(e) => setDeptFilter(e.target.value as 'all' | Department)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                >
                  <option value="all">All Departments</option>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="emp-status-filter" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="emp-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | EmployeeStatus)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active</option>
                  <option value="on_leave">On Leave</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </>
          )}
        </form>
      </search>

      {/* Responsive Table */}
      <div className="overflow-hidden rounded-2xl border border-violet-100 bg-white/95 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)]">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="employee-table-heading"
          className="responsive-table-wrapper max-h-[620px]"
        >
          <table>
            <caption className="sr-only">
              {isEmployeeRole
                ? 'Teammates showing name and team name only'
                : 'Employee directory with role, department, supervisor, active tasks, and status'}
            </caption>
            <thead>
              {isEmployeeRole ? (
                <tr className="border-b border-slate-200 bg-[#fbfbfe] text-left text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Teammate Name
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Team Name
                  </th>
                </tr>
              ) : (
                <tr className="border-b border-slate-200 bg-[#fbfbfe] text-left text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                    Employee
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                    Role &amp; Team
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                    Team Head
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                    Tasks
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                    Compensation
                  </th>
                  <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5 text-right"
                  >
                    Actions
                  </th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((emp) => {
                if (isEmployeeRole) {
                  return (
                    <tr key={emp.id} className="transition-colors hover:bg-slate-50/70">
                      <th
                        scope="row"
                        className="bg-white px-4 py-3.5 text-left font-normal"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex size-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-xs font-bold text-white shadow-sm ${emp.avatarTone || AVATAR_TONES[0]}`}
                          >
                            {getInitials(emp.name)}
                          </span>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-semibold text-[#141c2e]">
                              {emp.name}
                            </span>
                            {emp.id === currentUser.id && (
                              <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#0a5cf0]">
                                You
                              </span>
                            )}
                          </div>
                        </div>
                      </th>
                      <td data-label="Team Name" className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-violet-50/70 px-3 py-1 text-xs font-semibold text-[#141c2e]">
                          <Building2 className="size-3.5 shrink-0 text-violet-500" />
                          {emp.department}
                        </span>
                      </td>
                    </tr>
                  )
                }

                const supervisor = employees.find((s) => s.id === emp.supervisorId)
                const openTasks = tasks.filter(
                  (t) => t.assigneeId === emp.id && t.status !== 'completed',
                ).length
                const statusMeta = EMPLOYEE_STATUS_META[emp.status]
                const editable = canEditEmployee(currentUser, emp)
                const canSeeSalary =
                  currentUser.role === 'admin' ||
                  emp.id === currentUser.id ||
                  (currentUser.role === 'supervisor' && emp.supervisorId === currentUser.id)

                return (
                  <tr
                    key={emp.id}
                    className="transition-colors hover:bg-slate-50/70"
                  >
                    <th
                      scope="row"
                      className="bg-white px-4 py-3.5 text-left font-normal"
                    >
                      <div className="flex items-center gap-3">
                        <span className="relative shrink-0">
                          <span
                            className={`flex size-9 items-center justify-center rounded-2xl bg-gradient-to-br text-xs font-bold text-white shadow-sm ${emp.avatarTone || AVATAR_TONES[0]}`}
                          >
                            {getInitials(emp.name)}
                          </span>
                          {emp.role === 'employee' && presenceByEmployee[emp.id]?.isOnline && (
                            <span
                              title="Online now"
                              className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-white bg-emerald-500"
                            />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-semibold text-[#141c2e]">
                              {emp.name}
                            </span>
                            {emp.id === currentUser.id && (
                              <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#0a5cf0]">
                                You
                              </span>
                            )}
                            {emp.role === 'employee' && presenceByEmployee[emp.id]?.isOnline && (
                              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                                Online
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-slate-500">{emp.email}</p>
                        </div>
                      </div>
                    </th>

                    <td data-label="Role & Team" className="px-3 py-3.5">
                      <p className="font-semibold text-[#141c2e]">{emp.title}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                        <Building2 className="size-3.5 shrink-0 text-violet-500" />
                        <span>
                          {emp.department} · {ROLE_LABELS[emp.role]}
                        </span>
                      </p>
                    </td>

                    <td data-label="Team Head" className="whitespace-nowrap px-3 py-3.5 text-slate-600">
                      {supervisor ? (
                        <span className="font-medium text-slate-700">{supervisor.name}</span>
                      ) : (
                        <span className="text-xs text-slate-400">Executive</span>
                      )}
                    </td>

                    <td data-label="Open Tasks" className="whitespace-nowrap px-3 py-3.5">
                      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
                        {openTasks} open
                      </span>
                    </td>

                    <td data-label="Compensation" className="whitespace-nowrap px-3 py-3.5">
                      {canSeeSalary ? (
                        <div>
                          <p className="font-semibold text-[#141c2e]">
                            {formatCurrency(emp.monthlySalary)}
                            <span className="text-xs font-normal text-slate-400">/mo</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatCurrency(emp.hourlyRate)}/hr rate
                          </p>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Restricted</span>
                      )}
                    </td>

                    <td data-label="Status" className="whitespace-nowrap px-3 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badge}`}
                      >
                        <span className={`size-1.5 rounded-full ${statusMeta.dot}`} />
                        {statusMeta.label}
                      </span>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-400">
                        <MapPin className="size-3 shrink-0" />
                        {emp.location}
                      </p>
                    </td>

                    <td data-label="Actions" className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openCredentialsModal(emp)}
                            title="View or reset login credentials"
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50/70 px-2.5 py-1.5 text-xs font-semibold text-violet-700 transition-colors hover:border-violet-300 hover:bg-violet-100"
                          >
                            <KeyRound className="size-3.5" />
                            Creds
                          </button>
                        )}

                        {editable ? (
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-blue-200 hover:text-[#0a5cf0]"
                          >
                            <Pencil className="size-3.5" />
                            Edit
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">View only</span>
                        )}

                        {isAdmin && emp.id !== currentUser.id && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(emp)}
                            aria-label={`Remove ${emp.name}`}
                            className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 transition-colors hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={isEmployeeRole ? 2 : 7}
                    className="px-6 py-12 text-center text-sm text-slate-500"
                  >
                    {isEmployeeRole
                      ? 'No teammates matched your search.'
                      : 'No employees matched your filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Employee Dialog */}
      <PortalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingEmployee ? `Edit ${editingEmployee.name}` : 'Add Team Member'}
        subtitle={
          isSelfLimitedEdit
            ? 'Update your availability status and work location.'
            : 'Configure role, reporting Team Head, and compensation details.'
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="portal-field">
              <label htmlFor="emp-form-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Full Name <span aria-hidden="true">*</span>
              </label>
              <input
                id="emp-form-name"
                type="text"
                required
                disabled={isSelfLimitedEdit}
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <p className="error-msg">Full name is required.</p>
            </div>

            <div className="portal-field">
              <label htmlFor="emp-form-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Work Email <span aria-hidden="true">*</span>
              </label>
              <input
                id="emp-form-email"
                type="email"
                required
                disabled={isSelfLimitedEdit}
                value={formState.email}
                onChange={(e) => setFormState((s) => ({ ...s, email: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <p className="error-msg">Enter a valid work email address.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="portal-field">
              <label htmlFor="emp-form-title" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Job Title <span aria-hidden="true">*</span>
              </label>
              <input
                id="emp-form-title"
                type="text"
                required
                disabled={isSelfLimitedEdit}
                value={formState.title}
                onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                placeholder="e.g. Technical SEO Lead"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-500"
              />
              <p className="error-msg">Job title is required.</p>
            </div>

            <div>
              <label htmlFor="emp-form-location" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Location
              </label>
              <input
                id="emp-form-location"
                type="text"
                value={formState.location}
                onChange={(e) => setFormState((s) => ({ ...s, location: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="emp-form-role" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Role
              </label>
              <select
                id="emp-form-role"
                disabled={!isAdmin}
                value={formState.role}
                onChange={(e) => setFormState((s) => ({ ...s, role: e.target.value as Role }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
              >
                <option value="employee">Employee</option>
                <option value="supervisor">Supervisor (Team Head)</option>
              </select>
            </div>

            <div>
              <label htmlFor="emp-form-dept" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Department
              </label>
              <select
                id="emp-form-dept"
                disabled={!isAdmin}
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

            <div>
              <label htmlFor="emp-form-status" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Status
              </label>
              <select
                id="emp-form-status"
                value={formState.status}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, status: e.target.value as EmployeeStatus }))
                }
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
            <div>
              <label htmlFor="emp-form-supervisor" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Team Head
              </label>
              <select
                id="emp-form-supervisor"
                disabled={!isAdmin}
                value={formState.supervisorId}
                onChange={(e) => setFormState((s) => ({ ...s, supervisorId: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
              >
                <option value="">None (Executive)</option>
                {supervisors
                  .filter((s) => s.id !== editingEmployee?.id)
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.department})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label htmlFor="emp-form-salary" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Monthly Salary (₹)
              </label>
              <input
                id="emp-form-salary"
                type="number"
                min={0}
                step={500}
                disabled={!isAdmin}
                value={formState.monthlySalary}
                onChange={(e) => setFormState((s) => ({ ...s, monthlySalary: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="emp-form-hourly" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Hourly Rate (₹)
              </label>
              <input
                id="emp-form-hourly"
                type="number"
                min={0}
                step={1}
                disabled={!isAdmin}
                value={formState.hourlyRate}
                onChange={(e) => setFormState((s) => ({ ...s, hourlyRate: e.target.value }))}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
              />
            </div>
          </div>

          {!editingEmployee && isAdmin && (
            <div className="space-y-3 rounded-2xl border border-blue-200/80 bg-[#fbfbfe] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound className="size-4 text-[#0a5cf0]" />
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#141c2e]">
                    Portal Login Credentials
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFormState((s) => ({
                      ...s,
                      initialPassword: generateTemporaryPassword(),
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0a5cf0] transition-colors hover:border-blue-300 hover:bg-blue-50"
                >
                  <RefreshCw className="size-3" />
                  Generate New
                </button>
              </div>

              <div>
                <label
                  htmlFor="emp-form-password"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Initial Password <span aria-hidden="true">*</span>
                </label>
                <p id="emp-form-pw-rules" className="mb-1.5 text-[11px] text-slate-500">
                  Login ID will be{' '}
                  <strong className="text-[#141c2e]">
                    {formState.email.trim() || 'work email above'}
                  </strong>
                  . Minimum 8 chars with uppercase, lowercase, number, and symbol.
                </p>
                <div className="relative">
                  <input
                    id="emp-form-password"
                    type={showInitialPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    aria-describedby="emp-form-pw-rules"
                    value={formState.initialPassword}
                    onChange={(e) =>
                      setFormState((s) => ({ ...s, initialPassword: e.target.value }))
                    }
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-3.5 pr-11 font-mono text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowInitialPassword((v) => !v)}
                    aria-pressed={showInitialPassword}
                    aria-label={showInitialPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
                  >
                    {showInitialPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={formState.mustChangePassword}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, mustChangePassword: e.target.checked }))
                  }
                  className="size-4 rounded border-slate-300 accent-[#0a5cf0]"
                />
                Require employee to set a new personal password on first sign-in
              </label>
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
              disabled={savingForm}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0] disabled:opacity-60"
            >
              <Plus className="size-4" />
              {savingForm
                ? 'Saving...'
                : editingEmployee
                  ? 'Save Changes'
                  : 'Create Employee & Creds'}
            </button>
          </div>
        </form>
      </PortalDialog>

      {/* Created / Manage Credentials Dialog */}
      <PortalDialog
        open={issuedCreds !== null}
        onClose={() => setIssuedCreds(null)}
        title={
          issuedCreds?.isNew
            ? 'Employee Added & Credentials Created'
            : `Login Credentials — ${issuedCreds?.name ?? ''}`
        }
        subtitle={
          issuedCreds
            ? `${ROLE_LABELS[issuedCreds.role]} · ${issuedCreds.department}`
            : undefined
        }
      >
        {issuedCreds && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-900">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                <span>
                  {issuedCreds.isNew
                    ? 'Account provisioned! Share these login credentials so this member can sign in immediately on the Portal Login screen.'
                    : 'Active credentials for this employee. You can copy the invite or issue a fresh password below.'}
                </span>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#fbfbfe] p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Work Email (Login ID)
                  </p>
                  <p className="truncate font-mono text-sm font-semibold text-[#141c2e]">
                    {issuedCreds.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyText('email', issuedCreds.email)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                >
                  {copiedKey === 'email' ? (
                    <>
                      <Check className="size-3.5 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">
                    Portal Password
                  </p>
                  {issuedCreds.password ? (
                    <p className="truncate font-mono text-sm font-semibold text-[#141c2e]">
                      {showNoticePassword ? issuedCreds.password : '••••••••••••'}
                    </p>
                  ) : (
                    <p className="text-xs font-medium text-slate-500">
                      Protected in Supabase Auth — reset below to issue a new password
                    </p>
                  )}
                </div>
                {issuedCreds.password && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNoticePassword((v) => !v)}
                      aria-pressed={showNoticePassword}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      {showNoticePassword ? (
                        <EyeOff className="size-3.5" />
                      ) : (
                        <Eye className="size-3.5" />
                      )}
                      {showNoticePassword ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyText('password', issuedCreds.password)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                    >
                      {copiedKey === 'password' ? (
                        <>
                          <Check className="size-3.5 text-emerald-600" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {!issuedCreds.isNew && issuedCreds.employeeId && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-slate-600">
                    Reset Employee Password
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setResetPasswordDraft(generateTemporaryPassword())
                      setResetError('')
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-[#fbfbfe] px-2.5 py-1 text-xs font-semibold text-[#0a5cf0] hover:bg-blue-50"
                  >
                    <RefreshCw className="size-3" />
                    Generate Password
                  </button>
                </div>

                {resetError && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {resetError}
                  </p>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={resetPasswordDraft}
                    onChange={(e) => {
                      setResetPasswordDraft(e.target.value)
                      if (resetError) setResetError('')
                    }}
                    placeholder="Enter or generate new password"
                    className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                  <button
                    type="button"
                    disabled={resettingPassword}
                    onClick={async () => {
                      const err = validatePasswordStrength(resetPasswordDraft)
                      if (err) {
                        setResetError(err)
                        return
                      }
                      if (!issuedCreds.employeeId) return
                      setResettingPassword(true)
                      const ok = await onResetEmployeePassword(issuedCreds.employeeId, {
                        password: resetPasswordDraft,
                        mustChangePassword: resetMustChange,
                      })
                      setResettingPassword(false)
                      if (!ok) {
                        setResetError('Failed to reset password. Please try again.')
                        return
                      }
                      setIssuedCreds((prev) =>
                        prev
                          ? {
                              ...prev,
                              password: resetPasswordDraft,
                              mustChangePassword: resetMustChange,
                            }
                          : null,
                      )
                      setResetPasswordDraft('')
                    }}
                    className="h-10 rounded-xl bg-[#0a5cf0] px-4 text-xs font-semibold text-white hover:bg-[#084fd0] disabled:opacity-60"
                  >
                    {resettingPassword ? 'Saving...' : 'Save New Password'}
                  </button>
                </div>

                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={resetMustChange}
                    onChange={(e) => setResetMustChange(e.target.checked)}
                    className="size-4 rounded border-slate-300 accent-[#0a5cf0]"
                  />
                  Require password change on next sign-in
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              {issuedCreds.password ? (
                <button
                  type="button"
                  onClick={() => {
                    const loginUrl =
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/login`
                        : '/login'
                    const invite = [
                      `Webtune Digitals — Team Portal Credentials`,
                      `Name: ${issuedCreds.name}`,
                      `Role: ${ROLE_LABELS[issuedCreds.role]} (${issuedCreds.department})`,
                      `Login URL: ${loginUrl}`,
                      `Email: ${issuedCreds.email}`,
                      `Password: ${issuedCreds.password}`,
                    ].join('\n')
                    void copyText('invite', invite)
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs font-semibold text-[#0a5cf0] hover:bg-blue-100"
                >
                  {copiedKey === 'invite' ? (
                    <>
                      <Check className="size-4 text-emerald-600" />
                      Full Invite Copied
                    </>
                  ) : (
                    <>
                      <Copy className="size-4" />
                      Copy Full Login Invite
                    </>
                  )}
                </button>
              ) : (
                <span className="text-xs text-slate-400">
                  Reset password above to generate a shareable invite.
                </span>
              )}

              <button
                type="button"
                onClick={() => setIssuedCreds(null)}
                className="rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </PortalDialog>

      {/* Team Credential Sheet Dialog (Admin only) */}
      <PortalDialog
        open={credSheetOpen}
        onClose={() => setCredSheetOpen(false)}
        title="Team Login Credential Sheet"
        subtitle="Portal login IDs, roles, access status, and default/issued credentials."
        size="wide"
      >
        {(() => {
          const seedByEmail = new Map(
            Object.values(INITIAL_PORTAL_STORE.credentialsByEmployeeId).map((c) => [
              normalizeEmail(c.email),
              c.password,
            ]),
          )

          const getSheetRow = (emp: Employee) => {
            const sessionCred = credentialsByEmployeeId[emp.id]
            const seedPassword = seedByEmail.get(normalizeEmail(emp.email))
            const passwordValue = sessionCred?.password ?? seedPassword ?? ''
            const passwordLabel = sessionCred?.password
              ? sessionCred.password
              : seedPassword
                ? `${seedPassword} (initial)`
                : 'Set in Supabase Auth'
            return { emp, passwordValue, passwordLabel }
          }

          const escapeCsvCell = (raw: string) => {
            const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw
            return `"${safe.replace(/"/g, '""')}"`
          }

          const handleDownloadCsv = () => {
            const loginUrl =
              typeof window !== 'undefined' ? `${window.location.origin}/login` : '/login'
            const header = [
              'Name',
              'Role',
              'Department',
              'Status',
              'Work Email',
              'Password / Auth',
              'Login URL',
            ]
            const rows = employees.map((emp) => {
              const { passwordLabel } = getSheetRow(emp)
              return [
                emp.name,
                ROLE_LABELS[emp.role],
                emp.department,
                EMPLOYEE_STATUS_META[emp.status].label,
                emp.email,
                passwordLabel,
                loginUrl,
              ]
                .map(escapeCsvCell)
                .join(',')
            })
            const csv = [header.map(escapeCsvCell).join(','), ...rows].join('\n')
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = 'webtune-team-credentials.csv'
            a.click()
            URL.revokeObjectURL(url)
          }

          const handleDownloadPdf = () => {
            downloadCredentialsPdf(
              employees.map((emp) => {
                const { passwordLabel } = getSheetRow(emp)
                return {
                  name: emp.name,
                  role: ROLE_LABELS[emp.role],
                  department: emp.department,
                  status: EMPLOYEE_STATUS_META[emp.status].label,
                  email: emp.email,
                  passwordLabel,
                }
              }),
            )
          }

          const handleCopySheet = () => {
            const lines = [
              '| Name | Role | Team | Status | Work Email | Password / Auth |',
              '| :--- | :--- | :--- | :--- | :--- | :--- |',
              ...employees.map((emp) => {
                const { passwordLabel } = getSheetRow(emp)
                return `| ${emp.name} | ${ROLE_LABELS[emp.role]} | ${emp.department} | ${EMPLOYEE_STATUS_META[emp.status].label} | ${emp.email} | ${passwordLabel} |`
              }),
            ]
            void copyText('cred-sheet', lines.join('\n'))
          }

          return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-[#fbfbfe] px-4 py-3">
                <p className="text-xs text-slate-600">
                  {employees.length} accounts (1 Firm Owner + {staffEmployees.length} Employees) ·
                  Login route:{' '}
                  <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#0a5cf0]">
                    /login
                  </code>
                </p>
                <button
                  type="button"
                  onClick={() => setShowSheetPasswords((v) => !v)}
                  aria-pressed={showSheetPasswords}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                >
                  {showSheetPasswords ? (
                    <>
                      <EyeOff className="size-3.5" />
                      Hide Passwords
                    </>
                  ) : (
                    <>
                      <Eye className="size-3.5" />
                      Reveal Passwords
                    </>
                  )}
                </button>
              </div>

              <div className="max-h-[340px] overflow-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-200 bg-[#fbfbfe] text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Member</th>
                      <th className="px-3 py-2.5">Role &amp; Team</th>
                      <th className="px-3 py-2.5">Email (Login ID)</th>
                      <th className="px-3 py-2.5">Password / Auth</th>
                      <th className="px-3.5 py-2.5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {employees.map((emp) => {
                      const { passwordValue, passwordLabel } = getSheetRow(emp)
                      return (
                        <tr key={emp.id} className="hover:bg-slate-50/70">
                          <td className="px-3.5 py-2.5">
                            <p className="font-semibold text-[#141c2e]">{emp.name}</p>
                            <p className="text-[11px] text-slate-400">
                              {EMPLOYEE_STATUS_META[emp.status].label}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            <p className="font-medium text-slate-800">{ROLE_LABELS[emp.role]}</p>
                            <p className="text-[11px] text-slate-400">{emp.department}</p>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                            {emp.email}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-[11px] text-slate-700">
                            {passwordValue
                              ? showSheetPasswords
                                ? passwordLabel
                                : '••••••••••'
                              : 'Set in Supabase Auth'}
                          </td>
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setCredSheetOpen(false)
                                openCredentialsModal(emp)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50/70 px-2 py-1 text-[11px] font-semibold text-violet-700 hover:bg-violet-100"
                            >
                              <KeyRound className="size-3" />
                              Reset
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopySheet}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-blue-200 hover:text-[#0a5cf0]"
                  >
                    {copiedKey === 'cred-sheet' ? (
                      <>
                        <Check className="size-3.5 text-emerald-600" />
                        Sheet Copied
                      </>
                    ) : (
                      <>
                        <Copy className="size-3.5" />
                        Copy Markdown Sheet
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs font-semibold text-[#0a5cf0] hover:bg-blue-100"
                  >
                    <Download className="size-3.5" />
                    Download CSV
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2 text-xs font-semibold text-violet-700 hover:bg-violet-100"
                  >
                    <Download className="size-3.5" />
                    Download PDF
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setCredSheetOpen(false)}
                  className="rounded-xl bg-[#0a5cf0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#084fd0]"
                >
                  Close
                </button>
              </div>
            </div>
          )
        })()}
      </PortalDialog>

      {/* Delete Confirmation Dialog */}
      <PortalDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Remove Team Member?"
        subtitle="This removes the employee from the active directory."
      >
        {deleteTarget && (
          <div className="space-y-5">
            <p className="text-sm leading-relaxed text-slate-600">
              Are you sure you want to remove{' '}
              <strong className="text-[#141c2e]">{deleteTarget.name}</strong> (
              {deleteTarget.title}) from the directory? Existing task and payment history
              will remain for audit logs.
            </p>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep Member
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEmployee(deleteTarget.id)
                  setDeleteTarget(null)
                }}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
              >
                Remove Member
              </button>
            </div>
          </div>
        )}
      </PortalDialog>
    </div>
  )
}
