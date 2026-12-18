import { createDefaultPresence, INITIAL_PORTAL_STORE } from '@/lib/portal-data'
import { getSupabaseBrowserClient } from './client'
import type {
  Department,
  Employee,
  EmployeeCredentialInput,
  EmployeeStatus,
  Payment,
  PaymentStatus,
  PaymentType,
  PayoutDetails,
  PayoutMode,
  PortalStore,
  Role,
  Task,
  TaskAttachment,
  TaskLink,
  TaskPriority,
  TaskStatus,
  TaskTimeLog,
  WorkPresence,
} from '@/lib/portal-types'

type DbEmployeeRow = {
  id: string
  auth_user_id: string | null
  name: string
  email: string
  role: Role
  title: string
  department: Department
  supervisor_id: string | null
  status: EmployeeStatus
  monthly_salary: number | string
  hourly_rate: number | string
  joined_at: string
  avatar_tone: string
  location: string
  is_online: boolean
  last_online_at: string | null
  credentials_created_at: string | null
  must_change_password: boolean
  last_login_at: string | null
  payout_mode: PayoutMode | null
  payout_account_holder: string | null
  payout_bank_name: string | null
  payout_account_number: string | null
  payout_ifsc_code: string | null
  payout_upi_id: string | null
  payout_handle: string | null
  payout_updated_at: string | null
}

type DbTaskLinkRow = {
  id: string
  task_id: string
  label: string
  url: string
}

type DbTaskAttachmentRow = {
  id: string
  task_id: string
  file_name: string
  file_size: number | string
  mime_type: string
  storage_path: string
  uploaded_by_id: string | null
  created_at: string
}

type DbTaskRow = {
  id: string
  task_code: string
  title: string
  description: string
  department: Department
  assignee_id: string
  created_by_id: string | null
  priority: TaskPriority
  status: TaskStatus
  due_date: string
  estimated_hours: number | string
  logged_hours: number | string
  payout_bonus: number | string
  submission_notes: string
  submitted_at: string | null
  updated_at: string
  task_links?: DbTaskLinkRow[]
  task_attachments?: DbTaskAttachmentRow[]
}

type DbPaymentRow = {
  id: string
  payment_code: string
  employee_id: string
  type: PaymentType
  amount: number | string
  period: string
  description: string
  related_task_id: string | null
  status: PaymentStatus
  requested_by_id: string | null
  supervisor_approved_by_id: string | null
  paid_at: string | null
  utr_number: string | null
  payout_mode_snapshot: PayoutMode | null
  payout_destination_snapshot: string | null
  created_at: string
}

type DbWorkSessionRow = {
  id: string
  employee_id: string
  work_date: string
  started_at: string
  ended_at: string | null
  duration_seconds: number
}

type DbTaskTimeLogRow = {
  id: string
  task_id: string
  employee_id: string
  started_at: string
  stopped_at: string | null
  duration_seconds: number
}

export function mapDbEmployee(row: DbEmployeeRow): Employee {
  const payoutDetails: PayoutDetails | undefined = row.payout_mode
    ? {
        mode: row.payout_mode,
        accountHolderName: row.payout_account_holder || row.name,
        bankName: row.payout_bank_name || undefined,
        accountNumber: row.payout_account_number || undefined,
        ifscOrRouting: row.payout_ifsc_code || undefined,
        upiId: row.payout_upi_id || undefined,
        payoutHandle: row.payout_handle || undefined,
        updatedAt: row.payout_updated_at
          ? String(row.payout_updated_at).slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      }
    : undefined

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    title: row.title,
    department: row.department,
    supervisorId: row.supervisor_id ?? null,
    status: row.status,
    monthlySalary: Number(row.monthly_salary ?? 0),
    hourlyRate: Number(row.hourly_rate ?? 0),
    joinedAt: String(row.joined_at ?? '').slice(0, 10),
    avatarTone: row.avatar_tone,
    location: row.location,
    payoutDetails,
    mustChangePassword: Boolean(row.must_change_password),
    credentialsCreatedAt: row.credentials_created_at ?? undefined,
    lastLoginAt: row.last_login_at ?? undefined,
  }
}

async function getAccessToken(): Promise<string> {
  const supabase = getSupabaseBrowserClient()
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) {
    throw new Error('Your Supabase session has expired. Please sign in again.')
  }
  return token
}

export async function signInWithSupabase(
  email: string,
  password: string,
): Promise<{ employee: Employee }> {
  const supabase = getSupabaseBrowserClient()
  const normalized = email.trim().toLowerCase()
  const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
    email: normalized,
    password,
  })

  if (signInErr) {
    throw new Error(signInErr.message)
  }

  const { data: empRow, error: rpcErr } = await supabase.rpc('record_portal_login')
  if (!rpcErr && empRow) {
    return { employee: mapDbEmployee(empRow as DbEmployeeRow) }
  }

  if (rpcErr?.message?.toLowerCase().includes('inactive')) {
    await supabase.auth.signOut()
    throw new Error(rpcErr.message)
  }

  // Fallback direct lookup in case RPC has not been applied or session propagation lagged
  const authUid = signInData.user?.id
  if (authUid) {
    const { data: byUid } = await supabase
      .from('employees')
      .select('*')
      .eq('auth_user_id', authUid)
      .maybeSingle()

    if (byUid) {
      const mapped = mapDbEmployee(byUid as DbEmployeeRow)
      if (mapped.status === 'inactive') {
        await supabase.auth.signOut()
        throw new Error('This employee account is inactive. Contact your Firm Owner.')
      }
      return { employee: mapped }
    }
  }

  const { data: byEmail, error: emailLookupErr } = await supabase
    .from('employees')
    .select('*')
    .ilike('email', normalized)
    .maybeSingle()

  if (byEmail) {
    const mapped = mapDbEmployee(byEmail as DbEmployeeRow)
    if (mapped.status === 'inactive') {
      await supabase.auth.signOut()
      throw new Error('This employee account is inactive. Contact your Firm Owner.')
    }
    return { employee: mapped }
  }

  await supabase.auth.signOut()
  throw new Error(
    rpcErr?.message ||
      emailLookupErr?.message ||
      'This account is not linked to an active Webtune profile.',
  )
}

export async function signOutFromSupabase(): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  await supabase.auth.signOut()
}

export async function fetchSupabaseSessionEmployee(): Promise<Employee | null> {
  const supabase = getSupabaseBrowserClient()
  const { data: sessionData } = await supabase.auth.getSession()
  let user = sessionData.session?.user ?? null

  if (!user) {
    const { data: userData } = await supabase.auth.getUser()
    user = userData.user ?? null
  }
  if (!user) return null

  const { data: byUid } = await supabase
    .from('employees')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  let row = byUid as DbEmployeeRow | null
  if (!row && user.email) {
    const { data: byEmail } = await supabase
      .from('employees')
      .select('*')
      .ilike('email', user.email)
      .maybeSingle()
    row = (byEmail as DbEmployeeRow | null) ?? null
  }

  if (!row) {
    return null
  }

  const mapped = mapDbEmployee(row)
  if (mapped.status === 'inactive') {
    await supabase.auth.signOut()
    return null
  }

  return mapped
}

export async function loadSupabasePortalStore(): Promise<PortalStore> {
  const supabase = getSupabaseBrowserClient()
  const today = new Date().toISOString().slice(0, 10)

  const [empRes, taskRes, payRes, sessRes, logRes] = await Promise.all([
    supabase.from('employees').select('*').order('joined_at', { ascending: true }),
    supabase
      .from('tasks')
      .select('*, task_links(*), task_attachments(*)')
      .order('created_at', { ascending: false }),
    supabase.from('payments').select('*').order('created_at', { ascending: false }),
    supabase.from('employee_work_sessions').select('*').eq('work_date', today),
    supabase
      .from('task_time_logs')
      .select('*')
      .order('started_at', { ascending: false }),
  ])

  if (empRes.error) throw new Error(empRes.error.message)
  if (taskRes.error) throw new Error(taskRes.error.message)
  if (sessRes.error) throw new Error(sessRes.error.message)
  if (logRes.error) throw new Error(logRes.error.message)
  // Supervisor queries on payments return [] under RLS without error, but handle cleanly just in case
  const paymentRows = (payRes.data ?? []) as DbPaymentRow[]

  const employeeRows = (empRes.data ?? []) as DbEmployeeRow[]
  const taskRows = (taskRes.data ?? []) as DbTaskRow[]
  const sessionRows = (sessRes.data ?? []) as DbWorkSessionRow[]
  const logRows = (logRes.data ?? []) as DbTaskTimeLogRow[]

  const allAttachmentPaths = taskRows.flatMap((t) =>
    (t.task_attachments ?? []).map((a) => a.storage_path).filter(Boolean),
  )

  const signedUrlMap = new Map<string, string>()
  if (allAttachmentPaths.length > 0) {
    try {
      const { data: signedList } = await supabase.storage
        .from('task-attachments')
        .createSignedUrls(allAttachmentPaths, 3600)
      if (signedList) {
        for (const item of signedList) {
          if (item.path && item.signedUrl) {
            signedUrlMap.set(item.path, item.signedUrl)
          }
        }
      }
    } catch {
      // Ignore storage signed URL failure so workspace data still loads
    }
  }

  const taskCodeByDbId = new Map<string, string>()
  for (const row of taskRows) {
    taskCodeByDbId.set(row.id, row.task_code)
  }

  const employees: Employee[] = employeeRows.map(mapDbEmployee)

  const tasks: Task[] = taskRows.map((row) => ({
    id: row.task_code,
    dbId: row.id,
    title: row.title,
    description: row.description ?? '',
    department: row.department,
    assigneeId: row.assignee_id,
    createdById: row.created_by_id ?? '',
    priority: row.priority,
    status: row.status,
    dueDate: String(row.due_date ?? '').slice(0, 10),
    estimatedHours: Number(row.estimated_hours ?? 0),
    loggedHours: Number(row.logged_hours ?? 0),
    payoutBonus: Number(row.payout_bonus ?? 0),
    updatedAt: String(row.updated_at ?? '').slice(0, 10),
    submissionNotes: row.submission_notes || undefined,
    submittedAt: row.submitted_at ? String(row.submitted_at).slice(0, 10) : undefined,
    links: (row.task_links ?? []).map((lnk) => ({
      id: lnk.id,
      label: lnk.label,
      url: lnk.url,
    })),
    attachments: (row.task_attachments ?? []).map((att) => ({
      id: att.id,
      name: att.file_name,
      size: Number(att.file_size ?? 0),
      mimeType: att.mime_type,
      storagePath: att.storage_path,
      dataUrl: signedUrlMap.get(att.storage_path),
      uploadedAt: String(att.created_at ?? '').slice(0, 10),
      uploadedById: att.uploaded_by_id ?? row.assignee_id,
    })),
  }))

  const payments: Payment[] = paymentRows.map((row) => ({
    id: row.payment_code,
    dbId: row.id,
    employeeId: row.employee_id,
    type: row.type,
    amount: Number(row.amount ?? 0),
    period: row.period,
    description: row.description,
    relatedTaskId: row.related_task_id
      ? taskCodeByDbId.get(row.related_task_id) ?? undefined
      : undefined,
    status: row.status,
    requestedById: row.requested_by_id ?? '',
    supervisorApprovedById: row.supervisor_approved_by_id ?? undefined,
    paidAt: row.paid_at ? String(row.paid_at).slice(0, 10) : undefined,
    utrNumber: row.utr_number ?? undefined,
    payoutModeSnapshot: row.payout_mode_snapshot ?? undefined,
    payoutDestinationSnapshot: row.payout_destination_snapshot ?? undefined,
    createdAt: String(row.created_at ?? '').slice(0, 10),
  }))

  const presenceByEmployee: Record<string, WorkPresence> = {}
  for (const row of employeeRows) {
    const empSessions = sessionRows.filter((s) => s.employee_id === row.id)
    const completedSeconds = empSessions
      .filter((s) => s.ended_at !== null)
      .reduce((sum, s) => sum + Number(s.duration_seconds ?? 0), 0)
    const openSession = empSessions.find((s) => s.ended_at === null)
    const openLog = logRows.find((l) => l.employee_id === row.id && l.stopped_at === null)

    presenceByEmployee[row.id] = {
      ...createDefaultPresence(),
      isOnline: row.is_online,
      dailySeconds: completedSeconds,
      shiftStartedAt: row.is_online
        ? openSession
          ? Date.parse(openSession.started_at)
          : row.last_online_at
            ? Date.parse(row.last_online_at)
            : Date.now()
        : null,
      activeTaskId: openLog ? taskCodeByDbId.get(openLog.task_id) ?? null : null,
      taskStartedAt: openLog ? Date.parse(openLog.started_at) : null,
    }
  }

  const timeLogs: TaskTimeLog[] = logRows
    .filter((l) => l.stopped_at !== null)
    .map((l) => ({
      id: l.id,
      taskId: taskCodeByDbId.get(l.task_id) ?? l.task_id,
      employeeId: l.employee_id,
      startedAt: l.started_at,
      stoppedAt: l.stopped_at ?? l.started_at,
      durationSeconds: Number(l.duration_seconds ?? 0),
    }))

  return {
    employees,
    tasks,
    payments,
    presenceByEmployee,
    timeLogs,
    credentialsByEmployeeId: INITIAL_PORTAL_STORE.credentialsByEmployeeId,
  }
}

export async function dbSetWorkStatus(online: boolean): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('set_work_status', { p_online: online })
  if (error) throw new Error(error.message)
}

export async function dbStartTaskTimer(taskDbId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('start_task_timer', { p_task_id: taskDbId })
  if (error) throw new Error(error.message)
}

export async function dbStopTaskTimer(taskDbId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('stop_task_timer', { p_task_id: taskDbId })
  if (error) throw new Error(error.message)
}

export async function dbCreateEmployeeWithCredentials(
  payload: Omit<Employee, 'id' | 'avatarTone'>,
  credentialInput: EmployeeCredentialInput,
): Promise<Employee> {
  const token = await getAccessToken()
  const res = await fetch('/api/admin/employees', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      ...payload,
      password: credentialInput.password,
      mustChangePassword: credentialInput.mustChangePassword,
    }),
  })
  const data = (await res.json()) as { employee?: DbEmployeeRow; error?: string }
  if (!res.ok || !data.employee) {
    throw new Error(data.error || 'Failed to create employee and credentials.')
  }
  return mapDbEmployee(data.employee)
}

export async function dbUpdateEmployee(
  actorRole: Role,
  employeeId: string,
  payload: Omit<Employee, 'id' | 'avatarTone'>,
): Promise<void> {
  if (actorRole === 'admin') {
    const token = await getAccessToken()
    const res = await fetch(`/api/admin/employees/${encodeURIComponent(employeeId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    })
    const data = (await res.json()) as { error?: string }
    if (!res.ok) {
      throw new Error(data.error || 'Failed to update employee.')
    }
    return
  }

  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase
    .from('employees')
    .update({
      status: payload.status,
      location: payload.location,
    })
    .eq('id', employeeId)

  if (error) throw new Error(error.message)
}

export async function dbResetEmployeePassword(
  employeeId: string,
  credentialInput: EmployeeCredentialInput,
): Promise<void> {
  const token = await getAccessToken()
  const res = await fetch(
    `/api/admin/employees/${encodeURIComponent(employeeId)}/reset-password`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(credentialInput),
    },
  )
  const data = (await res.json()) as { error?: string }
  if (!res.ok) {
    throw new Error(data.error || 'Failed to reset employee password.')
  }
}

export async function dbDeleteEmployee(employeeId: string): Promise<void> {
  const token = await getAccessToken()
  const res = await fetch(`/api/admin/employees/${encodeURIComponent(employeeId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
  const data = (await res.json()) as { error?: string }
  if (!res.ok) {
    throw new Error(data.error || 'Failed to remove employee.')
  }
}

export async function dbUpdateOwnPassword(newPassword: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) throw new Error(error.message)
  const { error: rpcErr } = await supabase.rpc('mark_password_changed')
  if (rpcErr) throw new Error(rpcErr.message)
}

export async function dbSaveTask(
  actor: Employee,
  payload: Omit<Task, 'id' | 'updatedAt' | 'createdById'>,
  existingTask?: Task,
): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  if (existingTask?.dbId) {
    const updateBody =
      actor.role === 'supervisor'
        ? {
            assignee_id: payload.assigneeId,
            priority: payload.priority,
            due_date: payload.dueDate,
          }
        : {
            title: payload.title,
            description: payload.description,
            department: payload.department,
            assignee_id: payload.assigneeId,
            priority: payload.priority,
            status: payload.status,
            due_date: payload.dueDate,
            estimated_hours: payload.estimatedHours,
            logged_hours: payload.loggedHours,
            payout_bonus: payload.payoutBonus,
          }

    const { error } = await supabase
      .from('tasks')
      .update(updateBody)
      .eq('id', existingTask.dbId)
    if (error) throw new Error(error.message)
    return
  }

  const { error } = await supabase.from('tasks').insert({
    title: payload.title,
    description: payload.description,
    department: payload.department,
    assignee_id: payload.assigneeId,
    created_by_id: actor.id,
    priority: payload.priority,
    status: payload.status,
    due_date: payload.dueDate,
    estimated_hours: payload.estimatedHours,
    logged_hours: payload.loggedHours,
    payout_bonus: payload.payoutBonus,
  })
  if (error) throw new Error(error.message)
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',')
  const mimeMatch = header?.match(/data:([^;]+)/)
  const mime = mimeMatch?.[1] || 'application/octet-stream'
  const binary = atob(base64 || '')
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new Blob([bytes], { type: mime })
}

export async function dbSaveTaskDeliverables(
  actorId: string,
  task: Task,
  payload: {
    submissionNotes: string
    links: TaskLink[]
    attachments: TaskAttachment[]
  },
  submitForReview: boolean,
): Promise<void> {
  if (!task.dbId) throw new Error('Task database ID is missing.')
  const supabase = getSupabaseBrowserClient()

  // 1. Update task notes (without flipping status yet until files & links are saved)
  const { error: noteErr } = await supabase
    .from('tasks')
    .update({ submission_notes: payload.submissionNotes })
    .eq('id', task.dbId)
  if (noteErr) throw new Error(noteErr.message)

  // 2. Replace task links cleanly
  const { error: delLinksErr } = await supabase
    .from('task_links')
    .delete()
    .eq('task_id', task.dbId)
  if (delLinksErr) throw new Error(delLinksErr.message)

  if (payload.links.length > 0) {
    const { error: insLinksErr } = await supabase.from('task_links').insert(
      payload.links.map((lnk) => ({
        task_id: task.dbId,
        label: lnk.label,
        url: lnk.url,
        created_by_id: actorId,
      })),
    )
    if (insLinksErr) throw new Error(insLinksErr.message)
  }

  // 3. Remove deleted attachments & upload newly added files to Storage
  const existingAtts = task.attachments ?? []
  const keptIds = new Set(payload.attachments.map((a) => a.id))
  const removed = existingAtts.filter((a) => !keptIds.has(a.id))

  if (removed.length > 0) {
    const paths = removed.map((r) => r.storagePath).filter(Boolean) as string[]
    if (paths.length > 0) {
      await supabase.storage.from('task-attachments').remove(paths)
    }
    const { error: delAttErr } = await supabase
      .from('task_attachments')
      .delete()
      .in(
        'id',
        removed.map((r) => r.id),
      )
    if (delAttErr) throw new Error(delAttErr.message)
  }

  const newlyAdded = payload.attachments.filter((a) => !a.storagePath && a.dataUrl)
  for (const file of newlyAdded) {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
    const storagePath = `${task.dbId}/${Date.now()}-${safeName}`
    const blob = dataUrlToBlob(file.dataUrl!)

    const { error: upErr } = await supabase.storage
      .from('task-attachments')
      .upload(storagePath, blob, { contentType: file.mimeType, upsert: false })
    if (upErr) throw new Error(upErr.message)

    const { error: attInsertErr } = await supabase.from('task_attachments').insert({
      task_id: task.dbId,
      file_name: file.name,
      file_size: file.size,
      mime_type: file.mimeType,
      storage_path: storagePath,
      uploaded_by_id: actorId,
    })
    if (attInsertErr) throw new Error(attInsertErr.message)
  }

  // 4. Submit for review (validated by guard_task_update trigger in PostgreSQL)
  if (submitForReview) {
    const { error: submitErr } = await supabase
      .from('tasks')
      .update({
        status: 'in_review',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', task.dbId)
    if (submitErr) throw new Error(submitErr.message)
  }
}

export async function dbUpdateTaskStatus(
  task: Task,
  nextStatus: TaskStatus,
  triggerPayout: boolean,
): Promise<void> {
  if (!task.dbId) throw new Error('Task database ID is missing.')
  const supabase = getSupabaseBrowserClient()

  if (nextStatus === 'completed') {
    const { error } = await supabase.rpc('approve_task_and_queue_payout', {
      p_task_id: task.dbId,
      p_trigger_payout: triggerPayout,
    })
    if (error) throw new Error(error.message)
    return
  }

  const { error } = await supabase
    .from('tasks')
    .update({ status: nextStatus })
    .eq('id', task.dbId)
  if (error) throw new Error(error.message)
}

export async function dbLogTaskHours(taskDbId: string, nextLoggedHours: number): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase
    .from('tasks')
    .update({ logged_hours: nextLoggedHours })
    .eq('id', taskDbId)
  if (error) throw new Error(error.message)
}

export async function dbDeleteTask(taskDbId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.from('tasks').delete().eq('id', taskDbId)
  if (error) throw new Error(error.message)
}

export async function dbCreatePayment(
  actor: Employee,
  payload: {
    employeeId: string
    type: PaymentType
    amount: number
    period: string
    description: string
    relatedTaskDbId?: string
  },
): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const isAdmin = actor.role === 'admin'
  const { error } = await supabase.from('payments').insert({
    employee_id: payload.employeeId,
    type: payload.type,
    amount: payload.amount,
    period: payload.period,
    description: payload.description,
    related_task_id: payload.relatedTaskDbId ?? null,
    status: isAdmin ? 'supervisor_approved' : 'pending',
    requested_by_id: actor.id,
    supervisor_approved_by_id: isAdmin ? actor.id : null,
  })
  if (error) throw new Error(error.message)
}

export async function dbRunMonthlyPayroll(period: string): Promise<number> {
  const supabase = getSupabaseBrowserClient()
  const { data, error } = await supabase.rpc('run_monthly_payroll', {
    p_period: period,
  })
  if (error) throw new Error(error.message)
  return Number(data ?? 0)
}

export async function dbUpdatePayoutDetails(
  employeeId: string,
  details: PayoutDetails,
): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase
    .from('employees')
    .update({
      payout_mode: details.mode,
      payout_account_holder: details.accountHolderName,
      payout_bank_name: details.bankName ?? null,
      payout_account_number: details.accountNumber ?? null,
      payout_ifsc_code: details.ifscOrRouting ?? null,
      payout_upi_id: details.upiId ?? null,
      payout_handle: details.payoutHandle ?? null,
      payout_updated_at: new Date().toISOString(),
    })
    .eq('id', employeeId)
  if (error) throw new Error(error.message)
}

export async function dbDisbursePaymentWithUtr(
  paymentDbId: string,
  utrNumber: string,
): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.rpc('process_payment_with_utr', {
    p_payment_id: paymentDbId,
    p_utr_number: utrNumber,
  })
  if (error) throw new Error(error.message)
}

export async function dbRejectPayment(paymentDbId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase
    .from('payments')
    .update({ status: 'rejected' })
    .eq('id', paymentDbId)
  if (error) throw new Error(error.message)
}

export async function dbDeletePayment(paymentDbId: string): Promise<void> {
  const supabase = getSupabaseBrowserClient()
  const { error } = await supabase.from('payments').delete().eq('id', paymentDbId)
  if (error) throw new Error(error.message)
}
