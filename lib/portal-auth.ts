import { INITIAL_PORTAL_STORE } from './portal-data'
import type { Employee, EmployeeCredential, PortalStore, WorkPresence } from './portal-types'

export const PORTAL_STORAGE_KEY = 'webtune-ops-portal-v1'
export const SESSION_STORAGE_KEY = 'webtune-ops-session-v1'

export const PASSWORD_RULE_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function generateTemporaryPassword(prefix = 'Wt'): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const lower = 'abcdefghijkmnpqrstuvwxyz'
  const digits = '23456789'
  const symbols = '@#$!%'
  const all = upper + lower + digits + symbols

  const pick = (pool: string) => {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1)
      crypto.getRandomValues(buf)
      return pool[buf[0] % pool.length]
    }
    return pool[Math.floor(Math.random() * pool.length)]
  }

  const chars = [
    pick(upper),
    pick(lower),
    pick(digits),
    pick(symbols),
    pick(all),
    pick(all),
    pick(all),
    pick(all),
  ]

  for (let i = chars.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }

  return `${prefix}!${chars.join('')}`
}

export function validatePasswordStrength(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.'
  }
  if (!PASSWORD_RULE_REGEX.test(password)) {
    return 'Include uppercase, lowercase, a number, and a special character (e.g. @, #, !).'
  }
  return null
}

export function hydratePortalStore(nowMs: number): PortalStore {
  try {
    const raw = window.localStorage.getItem(PORTAL_STORAGE_KEY)
    if (!raw) {
      return patchPresenceTimestamps(INITIAL_PORTAL_STORE, nowMs)
    }

    const parsed = JSON.parse(raw) as Partial<PortalStore>
    if (!parsed.employees?.length || !parsed.tasks || !parsed.payments) {
      return patchPresenceTimestamps(INITIAL_PORTAL_STORE, nowMs)
    }

    const mergedCredentials: Record<string, EmployeeCredential> = {
      ...INITIAL_PORTAL_STORE.credentialsByEmployeeId,
      ...(parsed.credentialsByEmployeeId ?? {}),
    }

    for (const emp of parsed.employees) {
      if (!mergedCredentials[emp.id]) {
        mergedCredentials[emp.id] = {
          employeeId: emp.id,
          email: normalizeEmail(emp.email),
          password: emp.role === 'admin' ? 'Admin@2026' : emp.role === 'supervisor' ? 'Team@2026' : 'Work@2026',
          mustChangePassword: false,
          createdAt: emp.joinedAt ? `${emp.joinedAt}T09:00:00Z` : new Date(nowMs).toISOString(),
        }
      }
    }

    return patchPresenceTimestamps(
      {
        employees: parsed.employees,
        tasks: parsed.tasks,
        payments: parsed.payments,
        presenceByEmployee: parsed.presenceByEmployee ?? INITIAL_PORTAL_STORE.presenceByEmployee,
        timeLogs: parsed.timeLogs ?? INITIAL_PORTAL_STORE.timeLogs,
        credentialsByEmployeeId: mergedCredentials,
      },
      nowMs,
    )
  } catch {
    return patchPresenceTimestamps(INITIAL_PORTAL_STORE, nowMs)
  }
}

function patchPresenceTimestamps(store: PortalStore, nowMs: number): PortalStore {
  const patchedPresence: Record<string, WorkPresence> = {}
  for (const [empId, p] of Object.entries(store.presenceByEmployee)) {
    patchedPresence[empId] = {
      ...p,
      shiftStartedAt: p.isOnline && p.shiftStartedAt === null ? nowMs : p.shiftStartedAt,
    }
  }
  return {
    ...store,
    presenceByEmployee: patchedPresence,
  }
}

export function loadSavedSessionUserId(): string | null {
  try {
    return window.localStorage.getItem(SESSION_STORAGE_KEY)
  } catch {
    return null
  }
}

export function persistSessionUserId(userId: string | null): void {
  try {
    if (userId) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, userId)
    } else {
      window.localStorage.removeItem(SESSION_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors
  }
}

export type AuthAttemptResult =
  | { ok: true; employee: Employee; credential: EmployeeCredential }
  | { ok: false; error: string }

export function authenticatePortalUser(
  store: PortalStore,
  emailInput: string,
  passwordInput: string,
): AuthAttemptResult {
  const normalized = normalizeEmail(emailInput)
  if (!normalized || !passwordInput) {
    return { ok: false, error: 'Enter both your work email and password to sign in.' }
  }

  const employee = store.employees.find((e) => normalizeEmail(e.email) === normalized)
  if (!employee) {
    return {
      ok: false,
      error: 'No team account matches that email. Ask your Admin to create your credentials.',
    }
  }

  if (employee.status === 'inactive') {
    return {
      ok: false,
      error: 'This employee account is marked Inactive. Contact your Operations Admin to restore access.',
    }
  }

  const credential = store.credentialsByEmployeeId[employee.id]
  if (!credential || credential.password !== passwordInput) {
    return {
      ok: false,
      error: 'Incorrect password. Double-check your credentials or ask Admin to reset your password.',
    }
  }

  return { ok: true, employee, credential }
}
