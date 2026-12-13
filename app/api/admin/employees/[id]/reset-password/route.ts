import { NextResponse } from 'next/server'
import { validatePasswordStrength } from '@/lib/portal-auth'
import { requireAdminActor } from '@/lib/supabase/server-admin'

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor(request)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { id } = await context.params
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
  }

  const password = String(body.password ?? '')
  const mustChangePassword = Boolean(body.mustChangePassword)

  const strengthError = validatePasswordStrength(password)
  if (strengthError) {
    return NextResponse.json({ error: strengthError }, { status: 400 })
  }

  const { data: target, error: targetErr } = await auth.adminClient
    .from('employees')
    .select('id, name, email, auth_user_id, credentials_created_at')
    .eq('id', id)
    .maybeSingle()

  if (targetErr || !target) {
    return NextResponse.json({ error: 'Employee not found.' }, { status: 404 })
  }

  let authUserId = target.auth_user_id as string | null

  if (authUserId) {
    const { error: updErr } = await auth.adminClient.auth.admin.updateUserById(authUserId, {
      password,
      email_confirm: true,
    })
    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 400 })
    }
  } else {
    const { data: createdAuth, error: createErr } =
      await auth.adminClient.auth.admin.createUser({
        email: target.email,
        password,
        email_confirm: true,
        user_metadata: { name: target.name },
      })
    if (createErr || !createdAuth.user) {
      return NextResponse.json(
        { error: createErr?.message || 'Failed to create login user.' },
        { status: 400 },
      )
    }
    authUserId = createdAuth.user.id
  }

  const { error: dbErr } = await auth.adminClient
    .from('employees')
    .update({
      auth_user_id: authUserId,
      must_change_password: mustChangePassword,
      credentials_created_at: target.credentials_created_at ?? new Date().toISOString(),
    })
    .eq('id', id)

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 })
  }

  return NextResponse.json({ ok: true })
}
