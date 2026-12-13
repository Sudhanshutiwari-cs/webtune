import { NextResponse } from 'next/server'
import { AVATAR_TONES } from '@/lib/portal-data'
import { normalizeEmail, validatePasswordStrength } from '@/lib/portal-auth'
import { requireAdminActor } from '@/lib/supabase/server-admin'

export async function POST(request: Request) {
  const auth = await requireAdminActor(request)
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status })
  }

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 })
  }

  const name = String(body.name ?? '').trim()
  const email = normalizeEmail(String(body.email ?? ''))
  const title = String(body.title ?? '').trim()
  const role = String(body.role ?? 'employee')
  const department = String(body.department ?? 'SEO & Content')
  const supervisorId = body.supervisorId ? String(body.supervisorId) : null
  const status = String(body.status ?? 'active')
  const monthlySalary = Number(body.monthlySalary ?? 0)
  const hourlyRate = Number(body.hourlyRate ?? 0)
  const joinedAt = String(body.joinedAt ?? new Date().toISOString().slice(0, 10))
  const location = String(body.location ?? 'Remote, IN').trim() || 'Remote, IN'
  const password = String(body.password ?? '')
  const mustChangePassword = Boolean(body.mustChangePassword)

  if (!name || !email || !title) {
    return NextResponse.json(
      { error: 'Full name, work email, and job title are required.' },
      { status: 400 },
    )
  }

  const passwordError = validatePasswordStrength(password)
  if (passwordError) {
    return NextResponse.json({ error: passwordError }, { status: 400 })
  }

  const { data: existingEmp } = await auth.adminClient
    .from('employees')
    .select('id')
    .ilike('email', email)
    .maybeSingle()

  if (existingEmp) {
    return NextResponse.json(
      { error: 'An employee with this work email already exists.' },
      { status: 409 },
    )
  }

  const { data: createdAuth, error: authErr } =
    await auth.adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name },
    })

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: authErr?.message || 'Failed to provision Supabase login credentials.' },
      { status: 400 },
    )
  }

  const avatarTone = AVATAR_TONES[Math.floor(Math.random() * AVATAR_TONES.length)]
  const nowIso = new Date().toISOString()

  const { data: insertedEmp, error: insertErr } = await auth.adminClient
    .from('employees')
    .insert({
      auth_user_id: createdAuth.user.id,
      name,
      email,
      role,
      title,
      department,
      supervisor_id: supervisorId,
      status,
      monthly_salary: Number.isNaN(monthlySalary) ? 0 : monthlySalary,
      hourly_rate: Number.isNaN(hourlyRate) ? 0 : hourlyRate,
      joined_at: joinedAt,
      avatar_tone: avatarTone,
      location,
      credentials_created_at: nowIso,
      must_change_password: mustChangePassword,
    })
    .select('*')
    .single()

  if (insertErr || !insertedEmp) {
    await auth.adminClient.auth.admin.deleteUser(createdAuth.user.id)
    return NextResponse.json(
      { error: insertErr?.message || 'Failed to save employee record.' },
      { status: 400 },
    )
  }

  return NextResponse.json({ employee: insertedEmp }, { status: 201 })
}
