import { NextResponse } from 'next/server'
import { normalizeEmail } from '@/lib/portal-auth'
import { requireAdminActor } from '@/lib/supabase/server-admin'

export async function PATCH(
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

  const { data: target, error: targetErr } = await auth.adminClient
    .from('employees')
    .select('id, email, auth_user_id')
    .eq('id', id)
    .maybeSingle()

  if (targetErr || !target) {
    return NextResponse.json({ error: 'Employee not found.' }, { status: 404 })
  }

  const nextEmail = body.email ? normalizeEmail(String(body.email)) : target.email

  if (target.auth_user_id && nextEmail !== normalizeEmail(target.email)) {
    const { error: authUpdateErr } = await auth.adminClient.auth.admin.updateUserById(
      target.auth_user_id,
      { email: nextEmail, email_confirm: true },
    )
    if (authUpdateErr) {
      return NextResponse.json({ error: authUpdateErr.message }, { status: 400 })
    }
  }

  const { data: updated, error: updateErr } = await auth.adminClient
    .from('employees')
    .update({
      name: String(body.name ?? '').trim(),
      email: nextEmail,
      role: String(body.role ?? 'employee'),
      title: String(body.title ?? '').trim(),
      department: String(body.department ?? 'SEO & Content'),
      supervisor_id: body.supervisorId ? String(body.supervisorId) : null,
      status: String(body.status ?? 'active'),
      monthly_salary: Number(body.monthlySalary ?? 0),
      hourly_rate: Number(body.hourlyRate ?? 0),
      joined_at: String(body.joinedAt ?? new Date().toISOString().slice(0, 10)),
      location: String(body.location ?? 'Remote, IN').trim() || 'Remote, IN',
    })
    .eq('id', id)
    .select('*')
    .single()

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: updateErr?.message || 'Failed to update employee.' },
      { status: 400 },
    )
  }

  return NextResponse.json({ employee: updated })
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminActor(request)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  const { id } = await context.params
  if (id === auth.actorEmployeeId) {
    return NextResponse.json(
      { error: 'You cannot delete your own active Admin account.' },
      { status: 400 },
    )
  }

  const { data: target, error: targetErr } = await auth.adminClient
    .from('employees')
    .select('id, auth_user_id')
    .eq('id', id)
    .maybeSingle()

  if (targetErr || !target) {
    return NextResponse.json({ error: 'Employee not found.' }, { status: 404 })
  }

  const { error: deleteErr } = await auth.adminClient
    .from('employees')
    .delete()
    .eq('id', id)

  if (deleteErr) {
    const friendly =
      deleteErr.code === '23503'
        ? 'Cannot remove an employee who still has assigned tasks or payment history. Set their status to Inactive instead to revoke portal access.'
        : deleteErr.message
    return NextResponse.json({ error: friendly }, { status: 409 })
  }

  if (target.auth_user_id) {
    await auth.adminClient.auth.admin.deleteUser(target.auth_user_id)
  }

  return NextResponse.json({ ok: true })
}
