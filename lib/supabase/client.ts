import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let browserClient: SupabaseClient | null = null
const memoryStorage = new Map<string, string>()

function getSafeBrowserStorage() {
  return {
    getItem(key: string): string | null {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          const val = window.localStorage.getItem(key)
          if (val !== null) return val
        }
      } catch {
        // Fallback below when localStorage is blocked in strict Incognito
      }
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          const val = window.sessionStorage.getItem(key)
          if (val !== null) return val
        }
      } catch {
        // Fallback to memory map
      }
      return memoryStorage.get(key) ?? null
    },
    setItem(key: string, value: string): void {
      memoryStorage.set(key, value)
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(key, value)
          return
        }
      } catch {
        // Ignore and try sessionStorage
      }
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(key, value)
        }
      } catch {
        // Keep in-memory copy
      }
    },
    removeItem(key: string): void {
      memoryStorage.delete(key)
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.removeItem(key)
        }
      } catch {
        // Ignore
      }
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(key)
        }
      } catch {
        // Ignore
      }
    },
  }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  )
}

export function getSupabaseBrowserClient(): SupabaseClient {
  if (browserClient) return browserClient

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error('Supabase environment variables are not configured.')
  }

  browserClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: getSafeBrowserStorage(),
      // Avoid navigator.locks SecurityError / timeouts in Incognito or sandboxed browsers
      lock: async <R>(_name: string, _acquireTimeout: number, fn: () => Promise<R>) => {
        return await fn()
      },
    },
  })

  return browserClient
}
