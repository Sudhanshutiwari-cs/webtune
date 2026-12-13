import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function createSupabaseAdminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export async function requireAdminActor(request: Request): Promise<
  | { ok: true; adminClient: SupabaseClient; actorEmployeeId: string; actorAuthId: string }
  | { ok: false; status: number; error: string }
> {
  const authHeader = request.headers.get('authorization')
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''

  if (!token) {
    return { ok: false, status: 401, error: 'Missing Authorization bearer token.' }
  }

  const adminClient = createSupabaseAdminClient()
  const { data: userData, error: userErr } = await adminClient.auth.getUser(token)

  if (userErr || !userData.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session token.' }
  }

  const { data: emp, error: empErr } = await adminClient
    .from('employees')
    .select('id, role, status')
    .eq('auth_user_id', userData.user.id)
    .maybeSingle()

  if (empErr || !emp) {
    return { ok: false, status: 403, error: 'Authenticated employee profile not found.' }
  }

  if (emp.role !== 'admin' || emp.status === 'inactive') {
    return { ok: false, status: 403, error: 'Only active Admin accounts can manage team credentials.' }
  }

  return {
    ok: true,
    adminClient,
    actorEmployeeId: emp.id,
    actorAuthId: userData.user.id,
  }
}
