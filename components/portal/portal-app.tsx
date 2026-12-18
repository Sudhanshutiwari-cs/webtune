'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, X } from 'lucide-react'
import { Blob, RibbonTopRight } from '@/components/decorations'
import {
  PORTAL_STORAGE_KEY,
  generateTemporaryPassword,
  hydratePortalStore,
  loadSavedSessionUserId,
  normalizeEmail,
  persistSessionUserId,
} from '@/lib/portal-auth'
import {
  AVATAR_TONES,
  INITIAL_PORTAL_STORE,
  canAccessPayments,
  canApproveTask,
  canAssignTask,
  canCreateOrDeleteEmployees,
  canCreateTask,
  canDeletePayment,
  canDeleteTask,
  canDisbursePayment,
  canEditEmployee,
  canEditTask,
  canRejectPayment,
  createDefaultPresence,
  formatCurrency,
  formatDuration,
  formatPayoutSummary,
  isInSupervisorScope,
} from '@/lib/portal-data'
import { getSupabaseBrowserClient, isSupabaseConfigured } from '@/lib/supabase/client'
import {
  dbCreateEmployeeWithCredentials,
  dbCreatePayment,
  dbDeleteEmployee,
  dbDeletePayment,
  dbDeleteTask,
  dbDisbursePaymentWithUtr,
  dbLogTaskHours,
  dbRejectPayment,
  dbResetEmployeePassword,
  dbRunMonthlyPayroll,
  dbSaveTask,
  dbSaveTaskDeliverables,
  dbSetWorkStatus,
  dbStartTaskTimer,
  dbStopTaskTimer,
  dbUpdateEmployee,
  dbUpdateOwnPassword,
  dbUpdatePayoutDetails,
  dbUpdateTaskStatus,
  fetchSupabaseSessionEmployee,
  loadSupabasePortalStore,
  signOutFromSupabase,
} from '@/lib/supabase/portal-api'
import type {
  Employee,
  EmployeeCredentialInput,
  Payment,
  PayoutDetails,
  PortalStore,
  PortalTab,
  Task,
  TaskAttachment,
  TaskLink,
  TaskStatus,
  TaskTimeLog,
  WorkPresence,
} from '@/lib/portal-types'
import { ChangePasswordDialog } from './change-password-dialog'
import { EmployeesPanel } from './employees-panel'
import { PortalLoginScreen } from './login-screen'
import { OverviewPanel } from './overview-panel'
import { PaymentsPanel } from './payments-panel'
import { PortalHeader } from './portal-header'
import { TasksPanel } from './tasks-panel'
import { WorkTimerBar } from './work-timer-bar'

export function PortalApp() {
  const liveSupabase = isSupabaseConfigured()
  const [store, setStore] = useState<PortalStore>(INITIAL_PORTAL_STORE)
  const [activeUserId, setActiveUserId] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<PortalTab>('overview')
  const [changePasswordOpen, setChangePasswordOpen] = useState(false)
  const [reviewTaskId, setReviewTaskId] = useState<string | null>(null)
  const [processPaymentId, setProcessPaymentId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [nowMs, setNowMs] = useState<number>(0)

  const upsertEmployeeIntoStore = (employee: Employee) => {
    setStore((prev) => {
      const exists = prev.employees.some((e) => e.id === employee.id)
      return {
        ...prev,
        employees: exists
          ? prev.employees.map((e) => (e.id === employee.id ? employee : e))
          : [employee, ...prev.employees],
      }
    })
  }

  const refreshSupabaseStore = async () => {
    const nextStore = await loadSupabasePortalStore()
    setStore((prev) => ({
      ...nextStore,
      credentialsByEmployeeId: prev.credentialsByEmployeeId,
    }))
    setNowMs(Date.now())
  }

  useEffect(() => {
    let cancelled = false
    const initialNow = Date.now()
    setNowMs(initialNow)

    const init = async () => {
      if (liveSupabase) {
        try {
          const sessionEmp = await fetchSupabaseSessionEmployee()
          if (sessionEmp && !cancelled) {
            upsertEmployeeIntoStore(sessionEmp)
            setActiveUserId(sessionEmp.id)
            try {
              const nextStore = await loadSupabasePortalStore()
              if (!cancelled) {
                setStore((prev) => ({
                  ...nextStore,
                  credentialsByEmployeeId: prev.credentialsByEmployeeId,
                }))
              }
            } catch (loadErr) {
              if (!cancelled) {
                setToast(
                  loadErr instanceof Error
                    ? loadErr.message
                    : 'Signed in, but failed to load full workspace tables.',
                )
              }
            }
          }
        } catch (err) {
          if (!cancelled) {
            setToast(
              err instanceof Error
                ? err.message
                : 'Failed to load portal session from Supabase.',
            )
          }
        } finally {
          if (!cancelled) setHydrated(true)
        }
        return
      }

      const hydratedStore = hydratePortalStore(initialNow)
      if (cancelled) return
      setStore(hydratedStore)

      const savedSessionId = loadSavedSessionUserId()
      if (
        savedSessionId &&
        hydratedStore.employees.some(
          (e) => e.id === savedSessionId && e.status !== 'inactive',
        )
      ) {
        setActiveUserId(savedSessionId)
      } else {
        persistSessionUserId(null)
        setActiveUserId(null)
      }
      setHydrated(true)
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [liveSupabase])

  useEffect(() => {
    if (!hydrated || !activeUserId) return
    const anyActive = Object.values(store.presenceByEmployee).some(
      (p) => p.isOnline || p.activeTaskId !== null,
    )
    if (!anyActive) return
    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(interval)
  }, [hydrated, activeUserId, store.presenceByEmployee])

  useEffect(() => {
    if (!hydrated || liveSupabase) return
    try {
      window.localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(store))
    } catch {
      // Ignore storage quota errors
    }
    persistSessionUserId(activeUserId)
  }, [store, activeUserId, hydrated, liveSupabase])

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  const signedInEmployee = activeUserId
    ? store.employees.find((e) => e.id === activeUserId && e.status !== 'inactive') ?? null
    : null

  const currentUser: Employee = signedInEmployee ?? store.employees[0]
  const currentCredential = store.credentialsByEmployeeId[currentUser.id]

  const currentPresence: WorkPresence =
    store.presenceByEmployee[currentUser.id] ?? createDefaultPresence()

  const liveDailySeconds =
    currentPresence.dailySeconds +
    (currentPresence.isOnline && currentPresence.shiftStartedAt && nowMs > 0
      ? Math.max(0, Math.floor((nowMs - currentPresence.shiftStartedAt) / 1000))
      : 0)

  const liveTaskElapsedSeconds =
    currentPresence.activeTaskId && currentPresence.taskStartedAt && nowMs > 0
      ? Math.max(0, Math.floor((nowMs - currentPresence.taskStartedAt) / 1000))
      : 0

  const activeTimerTask = currentPresence.activeTaskId
    ? store.tasks.find((t) => t.id === currentPresence.activeTaskId) ?? null
    : null

  const notify = (message: string) => setToast(message)

  // Work status (Online/Offline) & task timer actions
  const stopTimerIntoState = (
    prev: PortalStore,
    employeeId: string,
    now: number,
  ): { nextStore: PortalStore; stoppedTaskId: string | null; durationSeconds: number } => {
    const presence = prev.presenceByEmployee[employeeId] ?? createDefaultPresence()
    if (!presence.activeTaskId || !presence.taskStartedAt) {
      return { nextStore: prev, stoppedTaskId: null, durationSeconds: 0 }
    }

    const durationSeconds = Math.max(1, Math.floor((now - presence.taskStartedAt) / 1000))
    const stoppedTaskId = presence.activeTaskId
    const newLog: TaskTimeLog = {
      id: `LOG-${101 + prev.timeLogs.length}`,
      taskId: stoppedTaskId,
      employeeId,
      startedAt: new Date(presence.taskStartedAt).toISOString(),
      stoppedAt: new Date(now).toISOString(),
      durationSeconds,
    }
    const today = new Date(now).toISOString().slice(0, 10)

    return {
      stoppedTaskId,
      durationSeconds,
      nextStore: {
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === stoppedTaskId
            ? {
                ...t,
                loggedHours: Math.round((t.loggedHours + durationSeconds / 3600) * 100) / 100,
                updatedAt: today,
              }
            : t,
        ),
        timeLogs: [newLog, ...prev.timeLogs],
        presenceByEmployee: {
          ...prev.presenceByEmployee,
          [employeeId]: {
            ...presence,
            activeTaskId: null,
            taskStartedAt: null,
          },
        },
      },
    }
  }

  const handleToggleOnline = async () => {
    if (currentUser.role !== 'employee') return
    const nextOnline = !currentPresence.isOnline
    if (liveSupabase) {
      try {
        await dbSetWorkStatus(nextOnline)
        await refreshSupabaseStore()
        notify(
          nextOnline
            ? `${currentUser.name} is now Online — daily shift timer started.`
            : 'Status set to Offline — daily shift timer paused.',
        )
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update online status.')
      }
      return
    }

    const now = Date.now()
    setNowMs(now)

    if (!currentPresence.isOnline) {
      setStore((prev) => {
        const p = prev.presenceByEmployee[currentUser.id] ?? createDefaultPresence()
        return {
          ...prev,
          presenceByEmployee: {
            ...prev.presenceByEmployee,
            [currentUser.id]: {
              ...p,
              isOnline: true,
              shiftStartedAt: now,
            },
          },
        }
      })
      notify(`${currentUser.name} is now Online — daily shift timer started.`)
      return
    }

    // Going Offline: stop any active task timer and accumulate daily shift seconds
    let stoppedId: string | null = null
    setStore((prev) => {
      const { nextStore, stoppedTaskId } = stopTimerIntoState(prev, currentUser.id, now)
      stoppedId = stoppedTaskId
      const p = nextStore.presenceByEmployee[currentUser.id] ?? createDefaultPresence()
      const addedShiftSeconds = p.shiftStartedAt
        ? Math.max(0, Math.floor((now - p.shiftStartedAt) / 1000))
        : 0

      return {
        ...nextStore,
        presenceByEmployee: {
          ...nextStore.presenceByEmployee,
          [currentUser.id]: {
            ...p,
            isOnline: false,
            dailySeconds: p.dailySeconds + addedShiftSeconds,
            shiftStartedAt: null,
            activeTaskId: null,
            taskStartedAt: null,
          },
        },
      }
    })
    notify(
      stoppedId
        ? `Status set to Offline. Stopped ${stoppedId} timer & paused daily shift.`
        : `Status set to Offline — daily shift timer paused.`,
    )
  }

  const handleStartTaskTimer = async (taskId: string) => {
    if (currentUser.role !== 'employee') return
    if (!currentPresence.isOnline) {
      notify('Turn your status Online first before starting a task timer.')
      return
    }
    const task = store.tasks.find((t) => t.id === taskId)
    if (!task) return

    if (liveSupabase) {
      if (!task.dbId) return
      try {
        await dbStartTaskTimer(task.dbId)
        await refreshSupabaseStore()
        notify(`Started timer for ${taskId}. Stop the timer when ready to submit.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to start task timer.')
      }
      return
    }

    const now = Date.now()
    setNowMs(now)
    const today = new Date(now).toISOString().slice(0, 10)

    setStore((prev) => {
      const { nextStore } = stopTimerIntoState(prev, currentUser.id, now)
      const p = nextStore.presenceByEmployee[currentUser.id] ?? createDefaultPresence()

      return {
        ...nextStore,
        tasks: nextStore.tasks.map((t) =>
          t.id === taskId && t.status === 'todo'
            ? { ...t, status: 'in_progress', updatedAt: today }
            : t,
        ),
        presenceByEmployee: {
          ...nextStore.presenceByEmployee,
          [currentUser.id]: {
            ...p,
            activeTaskId: taskId,
            taskStartedAt: now,
          },
        },
      }
    })
    notify(`Started timer for ${taskId}. Stop the timer when ready to submit.`)
  }

  const handleStopTaskTimer = async () => {
    if (currentUser.role !== 'employee') return
    if (!currentPresence.activeTaskId || !currentPresence.taskStartedAt) return
    const stoppedId = currentPresence.activeTaskId
    const now = Date.now()
    const elapsed = Math.max(1, Math.floor((now - currentPresence.taskStartedAt) / 1000))

    if (liveSupabase) {
      const task = store.tasks.find((t) => t.id === stoppedId)
      if (!task?.dbId) return
      try {
        await dbStopTaskTimer(task.dbId)
        await refreshSupabaseStore()
        notify(`Stopped ${stoppedId} timer (+${formatDuration(elapsed)}). Ready to submit!`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to stop task timer.')
      }
      return
    }

    setStore((prev) => stopTimerIntoState(prev, currentUser.id, now).nextStore)
    notify(`Stopped ${stoppedId} timer (+${formatDuration(elapsed)}). Ready to submit!`)
  }

  const handleAuthenticated = async (employee: Employee) => {
    if (liveSupabase) {
      upsertEmployeeIntoStore(employee)
      setActiveUserId(employee.id)
      setActiveTab('overview')
      setReviewTaskId(null)
      setProcessPaymentId(null)
      try {
        await refreshSupabaseStore()
        notify(`Signed in as ${employee.name}.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Failed to load workspace data.')
      }
      return
    }

    const nowIso = new Date().toISOString()
    setStore((prev) => ({
      ...prev,
      credentialsByEmployeeId: {
        ...prev.credentialsByEmployeeId,
        [employee.id]: {
          ...prev.credentialsByEmployeeId[employee.id],
          lastLoginAt: nowIso,
        },
      },
    }))
    setActiveUserId(employee.id)
    setActiveTab('overview')
    setReviewTaskId(null)
    setProcessPaymentId(null)
    notify(`Signed in as ${employee.name}.`)
  }

  const handleSignOut = async () => {
    if (liveSupabase) {
      await signOutFromSupabase()
    } else {
      persistSessionUserId(null)
    }
    setActiveUserId(null)
    setActiveTab('overview')
    setReviewTaskId(null)
    setProcessPaymentId(null)
    setChangePasswordOpen(false)
  }

  const handleResetEmployeePassword = async (
    employeeId: string,
    credentialInput: EmployeeCredentialInput,
  ): Promise<boolean> => {
    if (currentUser.role !== 'admin') return false
    const target = store.employees.find((e) => e.id === employeeId)
    if (!target) return false
    const nowIso = new Date().toISOString()

    if (liveSupabase) {
      try {
        await dbResetEmployeePassword(employeeId, credentialInput)
        await refreshSupabaseStore()
        setStore((prev) => ({
          ...prev,
          credentialsByEmployeeId: {
            ...prev.credentialsByEmployeeId,
            [employeeId]: {
              employeeId,
              email: normalizeEmail(target.email),
              password: credentialInput.password,
              mustChangePassword: credentialInput.mustChangePassword,
              createdAt: prev.credentialsByEmployeeId[employeeId]?.createdAt ?? nowIso,
              createdById: currentUser.id,
            },
          },
        }))
        notify(`Updated login password for ${target.name}.`)
        return true
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to reset employee password.')
        return false
      }
    }

    setStore((prev) => ({
      ...prev,
      credentialsByEmployeeId: {
        ...prev.credentialsByEmployeeId,
        [employeeId]: {
          employeeId,
          email: normalizeEmail(target.email),
          password: credentialInput.password,
          mustChangePassword: credentialInput.mustChangePassword,
          createdAt: prev.credentialsByEmployeeId[employeeId]?.createdAt ?? nowIso,
          createdById: currentUser.id,
          lastLoginAt: prev.credentialsByEmployeeId[employeeId]?.lastLoginAt,
        },
      },
    }))
    notify(`Updated login password for ${target.name}.`)
    return true
  }

  const handleUpdateOwnPassword = async (
    newPassword: string,
    currentPassword?: string,
  ): Promise<void> => {
    if (liveSupabase) {
      if (currentPassword) {
        const supabase = getSupabaseBrowserClient()
        const { error: verifyErr } = await supabase.auth.signInWithPassword({
          email: currentUser.email,
          password: currentPassword,
        })
        if (verifyErr) {
          throw new Error('Current password is incorrect.')
        }
      }
      await dbUpdateOwnPassword(newPassword)
      await refreshSupabaseStore()
      notify('Your portal password has been updated.')
      return
    }

    setStore((prev) => {
      const existing = prev.credentialsByEmployeeId[currentUser.id]
      return {
        ...prev,
        credentialsByEmployeeId: {
          ...prev.credentialsByEmployeeId,
          [currentUser.id]: {
            employeeId: currentUser.id,
            email: normalizeEmail(currentUser.email),
            password: newPassword,
            mustChangePassword: false,
            createdAt: existing?.createdAt ?? new Date().toISOString(),
            createdById: existing?.createdById,
            lastLoginAt: existing?.lastLoginAt,
          },
        },
      }
    })
    notify('Your portal password has been updated.')
  }

  // Employee CRUD
  const handleSaveEmployee = async (
    payload: Omit<Employee, 'id' | 'avatarTone'>,
    existingId?: string,
    credentialInput?: EmployeeCredentialInput,
  ): Promise<boolean> => {
    if (liveSupabase) {
      try {
        if (existingId) {
          const target = store.employees.find((e) => e.id === existingId)
          if (!target || !canEditEmployee(currentUser, target)) return false
          await dbUpdateEmployee(currentUser.role, existingId, payload)
          await refreshSupabaseStore()
          notify(`Updated ${payload.name}'s profile.`)
          return true
        }

        if (!canCreateOrDeleteEmployees(currentUser)) return false
        const creds = credentialInput ?? {
          password: generateTemporaryPassword(),
          mustChangePassword: false,
        }
        const created = await dbCreateEmployeeWithCredentials(payload, creds)
        await refreshSupabaseStore()
        setStore((prev) => ({
          ...prev,
          credentialsByEmployeeId: {
            ...prev.credentialsByEmployeeId,
            [created.id]: {
              employeeId: created.id,
              email: created.email,
              password: creds.password,
              mustChangePassword: creds.mustChangePassword,
              createdAt: new Date().toISOString(),
              createdById: currentUser.id,
            },
          },
        }))
        notify(`Added ${created.name} and provisioned Supabase credentials.`)
        return true
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save employee.')
        return false
      }
    }

    if (existingId) {
      const target = store.employees.find((e) => e.id === existingId)
      if (!target || !canEditEmployee(currentUser, target)) return false

      setStore((prev) => {
        const prevCred = prev.credentialsByEmployeeId[existingId]
        return {
          ...prev,
          employees: prev.employees.map((emp) => {
            if (emp.id !== existingId) return emp
            if (currentUser.role !== 'admin') {
              return {
                ...emp,
                status: payload.status,
                location: payload.location,
              }
            }
            return { ...emp, ...payload }
          }),
          credentialsByEmployeeId:
            currentUser.role === 'admin' && prevCred
              ? {
                  ...prev.credentialsByEmployeeId,
                  [existingId]: {
                    ...prevCred,
                    email: normalizeEmail(payload.email),
                  },
                }
              : prev.credentialsByEmployeeId,
        }
      })
      notify(`Updated ${payload.name}'s profile.`)
      return true
    }

    if (!canCreateOrDeleteEmployees(currentUser)) return false
    const nextNum = store.employees.length + 1
    const newEmp: Employee = {
      ...payload,
      email: normalizeEmail(payload.email),
      id: `emp-${Date.now().toString().slice(-4)}-${nextNum}`,
      avatarTone: AVATAR_TONES[nextNum % AVATAR_TONES.length],
    }
    const newPassword = credentialInput?.password || generateTemporaryPassword()
    setStore((prev) => ({
      ...prev,
      employees: [newEmp, ...prev.employees],
      credentialsByEmployeeId: {
        ...prev.credentialsByEmployeeId,
        [newEmp.id]: {
          employeeId: newEmp.id,
          email: newEmp.email,
          password: newPassword,
          mustChangePassword: credentialInput?.mustChangePassword ?? false,
          createdAt: new Date().toISOString(),
          createdById: currentUser.id,
        },
      },
      presenceByEmployee: {
        ...prev.presenceByEmployee,
        [newEmp.id]: createDefaultPresence(),
      },
    }))
    notify(`Added ${newEmp.name} and created portal credentials.`)
    return true
  }

  const handleDeleteEmployee = async (employeeId: string) => {
    if (!canCreateOrDeleteEmployees(currentUser) || employeeId === currentUser.id) return
    const target = store.employees.find((e) => e.id === employeeId)

    if (liveSupabase) {
      try {
        await dbDeleteEmployee(employeeId)
        await refreshSupabaseStore()
        if (target) notify(`Removed ${target.name} and revoked Supabase access.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to remove employee.')
      }
      return
    }

    setStore((prev) => {
      const nextCredentials = { ...prev.credentialsByEmployeeId }
      delete nextCredentials[employeeId]
      return {
        ...prev,
        employees: prev.employees.filter((e) => e.id !== employeeId),
        credentialsByEmployeeId: nextCredentials,
      }
    })
    if (target) notify(`Removed ${target.name} and revoked portal login.`)
  }

  // Task CRUD
  const handleSaveTask = async (
    payload: Omit<Task, 'id' | 'updatedAt' | 'createdById'>,
    existingId?: string,
  ) => {
    if (liveSupabase) {
      try {
        const existing = existingId
          ? store.tasks.find((t) => t.id === existingId)
          : undefined
        if (existingId && (!existing || !canAssignTask(currentUser, existing, store.employees))) {
          return
        }
        if (!existingId && !canCreateTask(currentUser)) return
        await dbSaveTask(currentUser, payload, existing)
        await refreshSupabaseStore()
        notify(
          existingId
            ? currentUser.role === 'supervisor'
              ? `Assigned task ${existingId} to ${store.employees.find((e) => e.id === payload.assigneeId)?.name ?? 'team member'}.`
              : `Updated task ${existingId}.`
            : `Created task: ${payload.title}`,
        )
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save task.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    if (existingId) {
      const existing = store.tasks.find((t) => t.id === existingId)
      if (!existing || !canAssignTask(currentUser, existing, store.employees)) return

      setStore((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          if (t.id !== existingId) return t
          if (currentUser.role === 'supervisor') {
            return {
              ...t,
              assigneeId: payload.assigneeId,
              priority: payload.priority,
              dueDate: payload.dueDate,
              updatedAt: today,
            }
          }
          return { ...t, ...payload, updatedAt: today }
        }),
      }))
      notify(
        currentUser.role === 'supervisor'
          ? `Assigned task ${existingId} to ${store.employees.find((e) => e.id === payload.assigneeId)?.name ?? 'team member'}.`
          : `Updated task ${existingId}.`,
      )
      return
    }

    if (!canCreateTask(currentUser)) return
    const nextId = `TSK-${201 + store.tasks.length}`
    const created: Task = {
      ...payload,
      id: nextId,
      createdById: currentUser.id,
      updatedAt: today,
    }
    setStore((prev) => ({
      ...prev,
      tasks: [created, ...prev.tasks],
    }))
    notify(`Created ${created.id}: ${created.title}`)
  }

  const handleSaveTaskDeliverables = async (
    taskId: string,
    payload: {
      submissionNotes: string
      links: TaskLink[]
      attachments: TaskAttachment[]
    },
    submitForReview: boolean,
  ) => {
    const task = store.tasks.find((t) => t.id === taskId)
    if (!task || !canEditTask(currentUser, task, store.employees)) return

    if (
      submitForReview &&
      currentUser.role === 'employee' &&
      task.assigneeId === currentUser.id
    ) {
      if (currentPresence.activeTaskId === task.id) {
        notify('Stop the task timer before submitting the task for review.')
        return
      }
      const hasStoppedSession =
        store.timeLogs.some(
          (l) => l.taskId === task.id && l.employeeId === currentUser.id,
        ) || task.loggedHours > 0
      if (!hasStoppedSession) {
        notify('Go Online, start the task timer, and stop it before submitting.')
        return
      }
    }

    if (liveSupabase) {
      try {
        await dbSaveTaskDeliverables(currentUser.id, task, payload, submitForReview)
        await refreshSupabaseStore()
        notify(
          submitForReview
            ? `Submitted ${taskId} with ${payload.attachments.length} file(s) & ${payload.links.length} link(s) for review.`
            : `Saved files, links & notes on ${taskId}.`,
        )
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save deliverables.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              submissionNotes: payload.submissionNotes,
              links: payload.links,
              attachments: payload.attachments,
              status: submitForReview ? 'in_review' : t.status,
              submittedAt: submitForReview ? today : t.submittedAt,
              updatedAt: today,
            }
          : t,
      ),
    }))

    notify(
      submitForReview
        ? `Submitted ${taskId} with ${payload.attachments.length} file(s) & ${payload.links.length} link(s) for review.`
        : `Saved files, links & notes on ${taskId}.`,
    )
  }

  const handleUpdateTaskStatus = async (
    taskId: string,
    status: TaskStatus,
    triggerPayout = false,
  ) => {
    const task = store.tasks.find((t) => t.id === taskId)
    if (!task) return

    if (status === 'completed' && !canApproveTask(currentUser, task, store.employees)) {
      return
    }
    if (!canEditTask(currentUser, task, store.employees)) return

    if (
      status === 'in_review' &&
      currentUser.role === 'employee' &&
      task.assigneeId === currentUser.id
    ) {
      if (currentPresence.activeTaskId === task.id) {
        notify('Stop the task timer before submitting the task for review.')
        return
      }
      const hasStoppedSession =
        store.timeLogs.some(
          (l) => l.taskId === task.id && l.employeeId === currentUser.id,
        ) || task.loggedHours > 0
      if (!hasStoppedSession) {
        notify('Go Online, start the task timer, and stop it before submitting.')
        return
      }
    }

    if (liveSupabase) {
      try {
        await dbUpdateTaskStatus(task, status, triggerPayout)
        await refreshSupabaseStore()
        if (status === 'completed' && triggerPayout && task.payoutBonus > 0) {
          notify(
            `Approved ${task.id} & queued ${formatCurrency(task.payoutBonus)} payout for disbursement.`,
          )
        } else {
          notify(`Task ${task.id} moved to ${status.replace('_', ' ')}.`)
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to update task status.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    setStore((prev) => {
      const updatedTasks = prev.tasks.map((t) =>
        t.id === taskId ? { ...t, status, updatedAt: today } : t,
      )

      let updatedPayments = prev.payments
      if (
        status === 'completed' &&
        triggerPayout &&
        task.payoutBonus > 0 &&
        !prev.payments.some((p) => p.relatedTaskId === task.id)
      ) {
        const payId = `PAY-${401 + prev.payments.length}`
        const isSup = currentUser.role === 'supervisor'
        const newPayment: Payment = {
          id: payId,
          employeeId: task.assigneeId,
          type: 'task_payout',
          amount: task.payoutBonus,
          period: 'Milestone',
          description: `Task completion payout: ${task.title}`,
          relatedTaskId: task.id,
          status: isSup || currentUser.role === 'admin' ? 'supervisor_approved' : 'pending',
          requestedById: currentUser.id,
          supervisorApprovedById:
            isSup || currentUser.role === 'admin' ? currentUser.id : undefined,
          createdAt: today,
        }
        updatedPayments = [newPayment, ...prev.payments]
      }

      return {
        ...prev,
        tasks: updatedTasks,
        payments: updatedPayments,
      }
    })

    if (status === 'completed' && triggerPayout && task.payoutBonus > 0) {
      notify(
        `Approved ${task.id} & queued ${formatCurrency(task.payoutBonus)} payout for disbursement.`,
      )
    } else {
      notify(`Task ${task.id} moved to ${status.replace('_', ' ')}.`)
    }
  }

  const handleLogTaskHours = async (taskId: string, hours: number) => {
    const task = store.tasks.find((t) => t.id === taskId)
    if (!task || !canEditTask(currentUser, task, store.employees)) return

    if (liveSupabase) {
      if (!task.dbId) return
      try {
        await dbLogTaskHours(task.dbId, hours)
        await refreshSupabaseStore()
        notify(`Logged ${hours}h on ${taskId}.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to log hours.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId ? { ...t, loggedHours: hours, updatedAt: today } : t,
      ),
    }))
    notify(`Logged ${hours}h on ${taskId}.`)
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!canDeleteTask(currentUser)) return
    if (liveSupabase) {
      const task = store.tasks.find((t) => t.id === taskId)
      if (!task?.dbId) return
      try {
        await dbDeleteTask(task.dbId)
        await refreshSupabaseStore()
        notify(`Deleted task ${taskId}.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to delete task.')
      }
      return
    }

    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }))
    notify(`Deleted task ${taskId}.`)
  }

  // Payment workflows
  const handleCreatePayment = async (
    payload: Omit<Payment, 'id' | 'createdAt' | 'requestedById' | 'status'>,
  ) => {
    if (!canAccessPayments(currentUser)) return
    if (liveSupabase) {
      try {
        const relatedTask = payload.relatedTaskId
          ? store.tasks.find((t) => t.id === payload.relatedTaskId)
          : undefined
        await dbCreatePayment(currentUser, {
          employeeId: payload.employeeId,
          type: payload.type,
          amount: payload.amount,
          period: payload.period,
          description: payload.description,
          relatedTaskDbId: relatedTask?.dbId,
        })
        await refreshSupabaseStore()
        notify(`Created payout request (${formatCurrency(payload.amount)}).`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to create payout entry.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    const payId = `PAY-${401 + store.payments.length}`
    const initialStatus = currentUser.role === 'admin' ? 'supervisor_approved' : 'pending'

    const created: Payment = {
      ...payload,
      id: payId,
      status: initialStatus,
      requestedById: currentUser.id,
      supervisorApprovedById: currentUser.role === 'admin' ? currentUser.id : undefined,
      createdAt: today,
    }

    setStore((prev) => ({
      ...prev,
      payments: [created, ...prev.payments],
    }))
    notify(`Created ${created.id} (${formatCurrency(created.amount)}).`)
  }

  const handleRunPayroll = async (period: string) => {
    if (currentUser.role !== 'admin') return
    if (liveSupabase) {
      try {
        const count = await dbRunMonthlyPayroll(period)
        await refreshSupabaseStore()
        notify(
          count > 0
            ? `Queued ${count} payroll entries for ${period}.`
            : `All active employees already have ${period} payroll queued.`,
        )
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to run payroll.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)

    const missing = store.employees.filter(
      (emp) =>
        emp.role !== 'admin' &&
        emp.status === 'active' &&
        emp.monthlySalary > 0 &&
        !store.payments.some(
          (p) =>
            p.employeeId === emp.id &&
            p.type === 'salary' &&
            p.period.toLowerCase() === period.toLowerCase() &&
            p.status !== 'rejected',
        ),
    )

    if (missing.length === 0) return

    const batch: Payment[] = missing.map((emp, idx) => ({
      id: `PAY-${401 + store.payments.length + idx}`,
      employeeId: emp.id,
      type: 'salary',
      amount: emp.monthlySalary,
      period,
      description: `Monthly base compensation — ${emp.title}`,
      status: 'supervisor_approved',
      requestedById: currentUser.id,
      supervisorApprovedById: currentUser.id,
      createdAt: today,
    }))

    setStore((prev) => ({
      ...prev,
      payments: [...batch, ...prev.payments],
    }))
    notify(`Queued ${batch.length} payroll entries for ${period}.`)
  }

  const handleUpdatePayoutDetails = async (employeeId: string, details: PayoutDetails) => {
    if (currentUser.id !== employeeId && currentUser.role !== 'admin') return
    if (liveSupabase) {
      try {
        await dbUpdatePayoutDetails(employeeId, details)
        await refreshSupabaseStore()
        notify('Saved receiving payment mode details.')
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to save payment mode.')
      }
      return
    }

    setStore((prev) => ({
      ...prev,
      employees: prev.employees.map((emp) =>
        emp.id === employeeId ? { ...emp, payoutDetails: details } : emp,
      ),
    }))
    notify('Saved receiving payment mode details.')
  }

  const handleDisbursePayment = async (paymentId: string, utrNumber: string) => {
    const payment = store.payments.find((p) => p.id === paymentId)
    if (!payment || !canDisbursePayment(currentUser, payment)) return
    const cleanedUtr = utrNumber.trim().toUpperCase()
    if (cleanedUtr.length < 6) {
      notify('Enter a valid UTR number (at least 6 characters) to complete payment.')
      return
    }

    if (liveSupabase) {
      if (!payment.dbId) return
      try {
        await dbDisbursePaymentWithUtr(payment.dbId, cleanedUtr)
        await refreshSupabaseStore()
        notify(`${paymentId} marked Paid (${formatCurrency(payment.amount)}) · UTR ${cleanedUtr}.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to process payment.')
      }
      return
    }

    const today = new Date().toISOString().slice(0, 10)
    const recipient = store.employees.find((e) => e.id === payment.employeeId)
    const pd = recipient?.payoutDetails

    setStore((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId
          ? {
              ...p,
              status: 'paid',
              paidAt: today,
              utrNumber: cleanedUtr,
              payoutModeSnapshot: pd?.mode,
              payoutDestinationSnapshot: pd ? formatPayoutSummary(pd) : 'External transfer',
            }
          : p,
      ),
    }))
    notify(`${paymentId} marked Paid (${formatCurrency(payment.amount)}) · UTR ${cleanedUtr}.`)
  }

  const handleRejectPayment = async (paymentId: string) => {
    const payment = store.payments.find((p) => p.id === paymentId)
    if (!payment || !canRejectPayment(currentUser, payment, store.employees)) return

    if (liveSupabase) {
      if (!payment.dbId) return
      try {
        await dbRejectPayment(payment.dbId)
        await refreshSupabaseStore()
        notify(`${paymentId} declined.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to reject payment.')
      }
      return
    }

    setStore((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === paymentId ? { ...p, status: 'rejected' } : p,
      ),
    }))
    notify(`${paymentId} declined.`)
  }

  const handleDeletePayment = async (paymentId: string) => {
    const payment = store.payments.find((p) => p.id === paymentId)
    if (!payment || !canDeletePayment(currentUser)) return

    if (liveSupabase) {
      if (!payment.dbId) return
      try {
        await dbDeletePayment(payment.dbId)
        await refreshSupabaseStore()
        notify(`Deleted payment entry ${paymentId}.`)
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to delete payment entry.')
      }
      return
    }

    setStore((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== paymentId),
    }))
    notify(`Deleted payment entry ${paymentId}.`)
  }

  // Badge counts scoped by active role (excludes Firm Owner from employee counts)
  const staffEmployees = store.employees.filter((e) => e.role !== 'admin')
  const scopedEmployeeCount =
    currentUser.role === 'employee'
      ? staffEmployees.filter((e) => e.department === currentUser.department).length
      : staffEmployees.length

  const scopedTaskCount = store.tasks.filter((t) => {
    if (currentUser.role === 'admin') return t.status !== 'completed'
    if (currentUser.role === 'employee') {
      return t.assigneeId === currentUser.id && t.status !== 'completed'
    }
    const assignee = store.employees.find((e) => e.id === t.assigneeId)
    return (
      t.status !== 'completed' &&
      (t.department === currentUser.department ||
        (assignee ? assignee.supervisorId === currentUser.id : false))
    )
  }).length

  const scopedPendingPayCount = store.payments.filter((p) => {
    if (p.status === 'paid' || p.status === 'rejected') return false
    if (currentUser.role === 'admin') return true
    if (currentUser.role === 'employee') return p.employeeId === currentUser.id
    const recipient = store.employees.find((e) => e.id === p.employeeId)
    return recipient ? isInSupervisorScope(currentUser, recipient) : false
  }).length

  const toastOverlay = (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex max-w-sm justify-end"
    >
      {toast && (
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-violet-200 bg-[#0a0f24] px-4 py-3 text-sm font-medium text-white shadow-xl shadow-indigo-950/30">
          <CheckCircle2 className="size-4 shrink-0 text-cyan-400" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="rounded-lg p-1 text-slate-400 hover:text-white"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </div>
  )

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fbfbfe] text-sm font-medium text-slate-500">
        Loading Webtune Operations Portal...
      </div>
    )
  }

  if (!signedInEmployee) {
    return (
      <>
        <PortalLoginScreen
          store={store}
          onAuthenticated={handleAuthenticated}
        />
        {toastOverlay}
      </>
    )
  }

  const mustForcePasswordChange = liveSupabase
    ? Boolean(currentUser.mustChangePassword)
    : Boolean(currentCredential?.mustChangePassword)

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#fbfbfe]">
      <RibbonTopRight className="-right-24 top-16 w-[480px] opacity-40 md:w-[680px]" />
      <Blob className="-left-40 top-64 h-[380px] w-[380px] bg-gradient-to-b from-sky-200/50 via-violet-200/40 to-orange-200/50" />

      <PortalHeader
        activeTab={activeTab}
        onTabChange={setActiveTab}
        currentUser={currentUser}
        onOpenChangePassword={() => setChangePasswordOpen(true)}
        onSignOut={handleSignOut}
        badges={{
          employees: scopedEmployeeCount,
          tasks: scopedTaskCount,
          pendingPayments: scopedPendingPayCount,
        }}
      />

      <main className="relative z-10 mx-auto max-w-[1280px] px-4 py-8 sm:px-6 md:py-10">
        {currentUser.role === 'employee' && (
          <WorkTimerBar
            currentUser={currentUser}
            isOnline={currentPresence.isOnline}
            dailySeconds={liveDailySeconds}
            activeTask={activeTimerTask}
            taskElapsedSeconds={liveTaskElapsedSeconds}
            activeTab={activeTab}
            onToggleOnline={handleToggleOnline}
            onStopTaskTimer={handleStopTaskTimer}
            onOpenTasks={() => setActiveTab('tasks')}
          />
        )}

        <div
          role="tabpanel"
          aria-labelledby={`portal-tab-${activeTab}`}
          tabIndex={0}
          className="outline-none"
        >
          {activeTab === 'overview' && (
            <OverviewPanel
              currentUser={currentUser}
              employees={store.employees}
              tasks={store.tasks}
              payments={store.payments}
              onNavigateTab={setActiveTab}
              onReviewTask={(taskId) => {
                setReviewTaskId(taskId)
                setActiveTab('tasks')
              }}
              onDisbursePayment={(paymentId) => {
                setProcessPaymentId(paymentId)
                setActiveTab('payments')
              }}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesPanel
              currentUser={currentUser}
              employees={store.employees}
              tasks={store.tasks}
              presenceByEmployee={store.presenceByEmployee}
              credentialsByEmployeeId={store.credentialsByEmployeeId}
              onSaveEmployee={handleSaveEmployee}
              onResetEmployeePassword={handleResetEmployeePassword}
              onDeleteEmployee={handleDeleteEmployee}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksPanel
              currentUser={currentUser}
              employees={store.employees}
              tasks={store.tasks}
              isOnline={currentPresence.isOnline}
              activeTaskId={currentPresence.activeTaskId}
              taskElapsedSeconds={liveTaskElapsedSeconds}
              timeLogs={store.timeLogs}
              onGoOnline={handleToggleOnline}
              onStartTaskTimer={handleStartTaskTimer}
              onStopTaskTimer={handleStopTaskTimer}
              onSaveTask={handleSaveTask}
              onSaveTaskDeliverables={handleSaveTaskDeliverables}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onLogTaskHours={handleLogTaskHours}
              onDeleteTask={handleDeleteTask}
              initialReviewTaskId={reviewTaskId}
              onClearInitialReviewTask={() => setReviewTaskId(null)}
            />
          )}

          {activeTab === 'payments' && canAccessPayments(currentUser) && (
            <PaymentsPanel
              currentUser={currentUser}
              employees={store.employees}
              tasks={store.tasks}
              payments={store.payments}
              onCreatePayment={handleCreatePayment}
              onRunPayroll={handleRunPayroll}
              onUpdatePayoutDetails={handleUpdatePayoutDetails}
              onDisburse={handleDisbursePayment}
              onReject={handleRejectPayment}
              onDeletePayment={handleDeletePayment}
              initialProcessPaymentId={processPaymentId}
              onClearInitialProcessPayment={() => setProcessPaymentId(null)}
            />
          )}
        </div>
      </main>

      {/* Password Change Modal (forced on first login if required by Admin, or manual) */}
      <ChangePasswordDialog
        open={mustForcePasswordChange || changePasswordOpen}
        forced={mustForcePasswordChange}
        userName={currentUser.name}
        userEmail={currentUser.email}
        currentExpectedPassword={liveSupabase ? undefined : currentCredential?.password}
        onClose={() => setChangePasswordOpen(false)}
        onSubmitNewPassword={handleUpdateOwnPassword}
      />

      {/* Polite status toast */}
      {toastOverlay}
    </div>
  )
}
