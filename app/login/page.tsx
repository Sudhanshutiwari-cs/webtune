'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { PortalLoginScreen } from '@/components/portal/login-screen'
import { INITIAL_PORTAL_STORE } from '@/lib/portal-data'
import {
  PORTAL_STORAGE_KEY,
  hydratePortalStore,
  loadSavedSessionUserId,
  persistSessionUserId,
} from '@/lib/portal-auth'
import { isSupabaseConfigured } from '@/lib/supabase/client'
import { fetchSupabaseSessionEmployee } from '@/lib/supabase/portal-api'
import type { Employee, PortalStore } from '@/lib/portal-types'

export default function PortalLoginPage() {
  const router = useRouter()
  const [store, setStore] = useState<PortalStore>(INITIAL_PORTAL_STORE)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    const init = async () => {
      if (isSupabaseConfigured()) {
        try {
          const existing = await fetchSupabaseSessionEmployee()
          if (existing && !cancelled) {
            router.replace('/portal')
            return
          }
        } catch {
          // Stay on login screen
        }
        if (!cancelled) setReady(true)
        return
      }

      const hydratedStore = hydratePortalStore(Date.now())
      if (cancelled) return
      setStore(hydratedStore)
      const savedSessionId = loadSavedSessionUserId()
      if (
        savedSessionId &&
        hydratedStore.employees.some(
          (e) => e.id === savedSessionId && e.status !== 'inactive',
        )
      ) {
        router.replace('/portal')
        return
      }
      setReady(true)
    }

    void init()
    return () => {
      cancelled = true
    }
  }, [router])

  const handleAuthenticated = (employee: Employee) => {
    if (!isSupabaseConfigured()) {
      const nowIso = new Date().toISOString()
      const nextStore: PortalStore = {
        ...store,
        credentialsByEmployeeId: {
          ...store.credentialsByEmployeeId,
          [employee.id]: {
            ...store.credentialsByEmployeeId[employee.id],
            lastLoginAt: nowIso,
          },
        },
      }
      setStore(nextStore)
      try {
        window.localStorage.setItem(PORTAL_STORAGE_KEY, JSON.stringify(nextStore))
      } catch {
        // Ignore storage quota errors
      }
      persistSessionUserId(employee.id)
    }
    router.push('/portal')
  }

  const handleResetDemo = () => {
    setStore(INITIAL_PORTAL_STORE)
    try {
      window.localStorage.removeItem(PORTAL_STORAGE_KEY)
    } catch {
      // Ignore
    }
    persistSessionUserId(null)
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fbfbfe] text-sm font-medium text-slate-500">
        Loading Webtune Portal...
      </div>
    )
  }

  return (
    <PortalLoginScreen
      store={store}
      onAuthenticated={handleAuthenticated}
      onResetDemo={isSupabaseConfigured() ? undefined : handleResetDemo}
    />
  )
}
