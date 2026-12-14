-- ============================================================================
-- Webtune Operations Suite — Supabase PostgreSQL Schema, RLS, Triggers & Seed
-- Modules: Employee Management, Task Management, Payment Management
-- Roles:   admin, supervisor (Team Head), employee
-- Run this entire file in the Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Enums (idempotent)
-- ----------------------------------------------------------------------------
do $$ begin
  if not exists (select 1 from pg_type where typname = 'app_role') then
    create type public.app_role as enum ('admin', 'supervisor', 'employee');
  end if;
  if not exists (select 1 from pg_type where typname = 'department_name') then
    create type public.department_name as enum ('Leadership', 'SEO & Content', 'Web & CRO', 'Paid Media');
  end if;
  if not exists (select 1 from pg_type where typname = 'employee_status') then
    create type public.employee_status as enum ('active', 'on_leave', 'inactive');
  end if;
  if not exists (select 1 from pg_type where typname = 'task_status') then
    create type public.task_status as enum ('todo', 'in_progress', 'in_review', 'completed');
  end if;
  if not exists (select 1 from pg_type where typname = 'task_priority') then
    create type public.task_priority as enum ('low', 'medium', 'high', 'urgent');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_type') then
    create type public.payment_type as enum ('salary', 'task_payout', 'bonus', 'reimbursement');
  end if;
  if not exists (select 1 from pg_type where typname = 'payment_status') then
    create type public.payment_status as enum ('pending', 'supervisor_approved', 'paid', 'rejected');
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Sequences for human-readable codes (TSK-209+, PAY-409+)
-- ----------------------------------------------------------------------------
create sequence if not exists public.task_code_seq start with 209 increment by 1;
create sequence if not exists public.payment_code_seq start with 409 increment by 1;

-- ----------------------------------------------------------------------------
-- 3. Core Tables
-- ----------------------------------------------------------------------------
create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null check (char_length(trim(name)) > 0),
  email text not null unique,
  role public.app_role not null default 'employee',
  title text not null check (char_length(trim(title)) > 0),
  department public.department_name not null default 'SEO & Content',
  supervisor_id uuid references public.employees(id) on delete set null,
  status public.employee_status not null default 'active',
  monthly_salary numeric(12, 2) not null default 0 check (monthly_salary >= 0),
  hourly_rate numeric(10, 2) not null default 0 check (hourly_rate >= 0),
  joined_at date not null default current_date,
  avatar_tone text not null default 'from-[#38a8f8] to-[#3ee0f5]',
  location text not null default 'Remote',
  is_online boolean not null default false,
  last_online_at timestamptz,
  credentials_created_at timestamptz,
  must_change_password boolean not null default false,
  last_login_at timestamptz,
  payout_mode text check (payout_mode in ('bank_transfer', 'upi', 'paypal', 'wise')),
  payout_account_holder text,
  payout_bank_name text,
  payout_account_number text,
  payout_ifsc_code text,
  payout_upi_id text,
  payout_handle text,
  payout_updated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint employees_no_self_supervisor check (supervisor_id is null or supervisor_id <> id)
);

alter table public.employees add column if not exists is_online boolean not null default false;
alter table public.employees add column if not exists last_online_at timestamptz;
alter table public.employees add column if not exists credentials_created_at timestamptz;
alter table public.employees add column if not exists must_change_password boolean not null default false;
alter table public.employees add column if not exists last_login_at timestamptz;
alter table public.employees add column if not exists payout_mode text;
alter table public.employees add column if not exists payout_account_holder text;
alter table public.employees add column if not exists payout_bank_name text;
alter table public.employees add column if not exists payout_account_number text;
alter table public.employees add column if not exists payout_ifsc_code text;
alter table public.employees add column if not exists payout_upi_id text;
alter table public.employees add column if not exists payout_handle text;
alter table public.employees add column if not exists payout_updated_at timestamptz;

create index if not exists idx_employees_role on public.employees(role);
create index if not exists idx_employees_department on public.employees(department);
create index if not exists idx_employees_supervisor on public.employees(supervisor_id);
create index if not exists idx_employees_email_lower on public.employees(lower(email));

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  task_code text not null unique default ('TSK-' || nextval('public.task_code_seq')::text),
  title text not null check (char_length(trim(title)) > 0),
  description text not null default '',
  department public.department_name not null,
  assignee_id uuid not null references public.employees(id) on delete restrict,
  created_by_id uuid references public.employees(id) on delete set null,
  priority public.task_priority not null default 'medium',
  status public.task_status not null default 'todo',
  due_date date not null default (current_date + 7),
  estimated_hours numeric(6, 2) not null default 0 check (estimated_hours >= 0),
  logged_hours numeric(6, 2) not null default 0 check (logged_hours >= 0),
  payout_bonus numeric(12, 2) not null default 0 check (payout_bonus >= 0),
  submission_notes text not null default '',
  submitted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tasks add column if not exists submission_notes text not null default '';
alter table public.tasks add column if not exists submitted_at timestamptz;

create index if not exists idx_tasks_assignee on public.tasks(assignee_id);
create index if not exists idx_tasks_department on public.tasks(department);
create index if not exists idx_tasks_status on public.tasks(status);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  payment_code text not null unique default ('PAY-' || nextval('public.payment_code_seq')::text),
  employee_id uuid not null references public.employees(id) on delete restrict,
  type public.payment_type not null,
  amount numeric(12, 2) not null check (amount > 0),
  period text not null default 'Dec 2026',
  description text not null check (char_length(trim(description)) > 0),
  related_task_id uuid references public.tasks(id) on delete set null,
  status public.payment_status not null default 'pending',
  requested_by_id uuid references public.employees(id) on delete set null,
  supervisor_approved_by_id uuid references public.employees(id) on delete set null,
  paid_at timestamptz,
  utr_number text,
  payout_mode_snapshot text,
  payout_destination_snapshot text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments add column if not exists utr_number text;
alter table public.payments add column if not exists payout_mode_snapshot text;
alter table public.payments add column if not exists payout_destination_snapshot text;

create index if not exists idx_payments_employee on public.payments(employee_id);
create index if not exists idx_payments_status on public.payments(status);
create index if not exists idx_payments_related_task on public.payments(related_task_id);

-- Daily Online Shift Sessions & Task-Wise Timers
create table if not exists public.employee_work_sessions (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees(id) on delete cascade,
  work_date date not null default current_date,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_work_sessions_emp_date
  on public.employee_work_sessions(employee_id, work_date);

create table if not exists public.task_time_logs (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  employee_id uuid not null references public.employees(id) on delete cascade,
  started_at timestamptz not null default now(),
  stopped_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_task_time_logs_task on public.task_time_logs(task_id);
create index if not exists idx_task_time_logs_emp on public.task_time_logs(employee_id);
create unique index if not exists idx_one_active_timer_per_employee
  on public.task_time_logs(employee_id)
  where stopped_at is null;

-- Task Deliverables: Reference Links & Uploaded Files
create table if not exists public.task_links (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  label text not null check (char_length(trim(label)) > 0),
  url text not null check (url ~* '^https?://'),
  created_by_id uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_links_task on public.task_links(task_id);

create table if not exists public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  file_name text not null check (char_length(trim(file_name)) > 0),
  file_size bigint not null default 0 check (file_size >= 0),
  mime_type text not null default 'application/octet-stream',
  storage_path text not null,
  uploaded_by_id uuid references public.employees(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_attachments_task on public.task_attachments(task_id);

-- ----------------------------------------------------------------------------
-- 4. Updated-at Utility Trigger
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_employees_updated_at on public.employees;
create trigger trg_employees_updated_at
  before update on public.employees
  for each row execute function public.set_updated_at();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

drop trigger if exists trg_payments_updated_at on public.payments;
create trigger trg_payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Auth Helper Functions (SECURITY DEFINER to avoid recursive RLS)
-- ----------------------------------------------------------------------------
create or replace function public.current_employee_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select id
  from public.employees
  where auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.current_employee_role()
returns public.app_role
language sql
stable
security definer
set search_path = public
as $$
  select role
  from public.employees
  where auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.current_employee_department()
returns public.department_name
language sql
stable
security definer
set search_path = public
as $$
  select department
  from public.employees
  where auth_user_id = auth.uid()
  limit 1;
$$;

create or replace function public.is_supervisor_of(target_emp_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.employees me
    join public.employees target on target.id = target_emp_id
    where me.auth_user_id = auth.uid()
      and me.role = 'supervisor'
      and (target.supervisor_id = me.id or target.department = me.department)
  );
$$;

-- ----------------------------------------------------------------------------
-- 6. Auto-link Supabase Auth User to Employee Row by Email on Sign-up
-- ----------------------------------------------------------------------------
create or replace function public.handle_auth_user_link()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is not null then
    update public.employees
    set
      auth_user_id = new.id,
      credentials_created_at = coalesce(credentials_created_at, now())
    where lower(email) = lower(new.email)
      and auth_user_id is null;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_link_employee on auth.users;
create trigger on_auth_user_created_link_employee
  after insert on auth.users
  for each row execute function public.handle_auth_user_link();

-- ----------------------------------------------------------------------------
-- 7. Field-Level Governance Triggers (prevents privilege/field tampering)
-- ----------------------------------------------------------------------------
create or replace function public.guard_employee_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
  actor_id uuid := public.current_employee_id();
begin
  -- Allow SQL editor / service_role migrations
  if auth.uid() is null then
    return new;
  end if;

  if actor_role = 'admin' then
    return new;
  end if;

  -- Non-admins cannot alter role, salary, hourly_rate, supervisor_id, department, email, or name
  if new.role is distinct from old.role
     or new.monthly_salary is distinct from old.monthly_salary
     or new.hourly_rate is distinct from old.hourly_rate
     or new.supervisor_id is distinct from old.supervisor_id
     or new.department is distinct from old.department
     or new.email is distinct from old.email
     or new.name is distinct from old.name
     or new.auth_user_id is distinct from old.auth_user_id
     or new.credentials_created_at is distinct from old.credentials_created_at
     or new.must_change_password is distinct from old.must_change_password then
    raise exception 'Only Admin can modify role, department, supervisor, identity, credentials, or compensation.';
  end if;

  if actor_role = 'employee' and new.id <> actor_id then
    raise exception 'Employees can only update their own profile status and location.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_employee_update on public.employees;
create trigger trg_guard_employee_update
  before update on public.employees
  for each row execute function public.guard_employee_update();

create or replace function public.guard_task_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
begin
  if auth.uid() is null or actor_role = 'admin' then
    return new;
  end if;

  if actor_role = 'supervisor' then
    -- Supervisors can assign/reassign team tasks (assignee_id, priority, due_date),
    -- but cannot create/edit scope/payout or approve completion.
    if new.title is distinct from old.title
       or new.description is distinct from old.description
       or new.department is distinct from old.department
       or new.estimated_hours is distinct from old.estimated_hours
       or new.payout_bonus is distinct from old.payout_bonus then
      raise exception 'Only Admin can modify task scope, department, hours, or milestone payout.';
    end if;

    if new.status = 'completed' and old.status <> 'completed' then
      raise exception 'Only Admin can review and approve tasks.';
    end if;

    return new;
  end if;

  -- Employees can only update logged_hours, deliverable notes, and submit for review
  if new.title is distinct from old.title
     or new.description is distinct from old.description
     or new.department is distinct from old.department
     or new.assignee_id is distinct from old.assignee_id
     or new.priority is distinct from old.priority
     or new.due_date is distinct from old.due_date
     or new.estimated_hours is distinct from old.estimated_hours
     or new.payout_bonus is distinct from old.payout_bonus then
    raise exception 'Employees can only update progress status, deliverables, and logged hours.';
  end if;

  if new.status = 'completed' and old.status <> 'completed' then
    raise exception 'Only Admin can review and approve tasks.';
  end if;

  if new.status = 'in_review' and old.status <> 'in_review' then
    if exists (
      select 1
      from public.task_time_logs l
      where l.task_id = new.id
        and l.employee_id = new.assignee_id
        and l.stopped_at is null
    ) then
      raise exception 'Stop the active task timer before submitting the task for review.';
    end if;

    if old.logged_hours <= 0 and not exists (
      select 1
      from public.task_time_logs l
      where l.task_id = new.id
        and l.employee_id = new.assignee_id
        and l.stopped_at is not null
    ) then
      raise exception 'Go online, start the task timer, and stop it before submitting.';
    end if;

    new.submitted_at := coalesce(new.submitted_at, now());
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_task_update on public.tasks;
create trigger trg_guard_task_update
  before update on public.tasks
  for each row execute function public.guard_task_update();

create or replace function public.guard_payment_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
  actor_id uuid := public.current_employee_id();
begin
  if auth.uid() is null then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if actor_role = 'supervisor' then
      raise exception 'Supervisors do not have access to payments.';
    end if;
    new.requested_by_id := coalesce(new.requested_by_id, actor_id);
    if actor_role = 'employee' then
      new.employee_id := actor_id;
      new.status := 'pending';
      new.supervisor_approved_by_id := null;
      new.paid_at := null;
    end if;
    return new;
  end if;

  -- UPDATE rules (Admin only)
  if actor_role = 'admin' then
    if new.status = 'paid' and old.status <> 'paid' then
      if char_length(trim(coalesce(new.utr_number, ''))) < 6 then
        raise exception 'A valid UTR / transaction reference number (min 6 chars) is required to mark a payment as Paid.';
      end if;
      new.utr_number := upper(trim(new.utr_number));
      if new.paid_at is null then
        new.paid_at := now();
      end if;
    end if;
    return new;
  end if;

  raise exception 'Only Admin can update payment records.';
end;
$$;

drop trigger if exists trg_guard_payment_write on public.payments;
create trigger trg_guard_payment_write
  before insert or update on public.payments
  for each row execute function public.guard_payment_write();

-- ----------------------------------------------------------------------------
-- 8. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.employees enable row level security;
alter table public.tasks enable row level security;
alter table public.payments enable row level security;

-- EMPLOYEES policies
drop policy if exists "employees_select_authenticated" on public.employees;
create policy "employees_select_authenticated"
  on public.employees for select
  to authenticated
  using (true);

drop policy if exists "employees_insert_admin" on public.employees;
create policy "employees_insert_admin"
  on public.employees for insert
  to authenticated
  with check (public.current_employee_role() = 'admin');

drop policy if exists "employees_update_scoped" on public.employees;
create policy "employees_update_scoped"
  on public.employees for update
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or id = public.current_employee_id()
    or (public.current_employee_role() = 'supervisor' and supervisor_id = public.current_employee_id())
  )
  with check (
    public.current_employee_role() = 'admin'
    or id = public.current_employee_id()
    or (public.current_employee_role() = 'supervisor' and supervisor_id = public.current_employee_id())
  );

drop policy if exists "employees_delete_admin" on public.employees;
create policy "employees_delete_admin"
  on public.employees for delete
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    and id <> public.current_employee_id()
  );

-- TASKS policies
drop policy if exists "tasks_select_scoped" on public.tasks;
create policy "tasks_select_scoped"
  on public.tasks for select
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or assignee_id = public.current_employee_id()
    or department = public.current_employee_department()
    or public.is_supervisor_of(assignee_id)
  );

drop policy if exists "tasks_insert_admin_supervisor" on public.tasks;
drop policy if exists "tasks_insert_admin" on public.tasks;
create policy "tasks_insert_admin"
  on public.tasks for insert
  to authenticated
  with check (public.current_employee_role() = 'admin');

drop policy if exists "tasks_update_scoped" on public.tasks;
create policy "tasks_update_scoped"
  on public.tasks for update
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or assignee_id = public.current_employee_id()
    or (
      public.current_employee_role() = 'supervisor'
      and (
        department = public.current_employee_department()
        or created_by_id = public.current_employee_id()
        or public.is_supervisor_of(assignee_id)
      )
    )
  )
  with check (
    public.current_employee_role() = 'admin'
    or assignee_id = public.current_employee_id()
    or (
      public.current_employee_role() = 'supervisor'
      and (
        department = public.current_employee_department()
        or created_by_id = public.current_employee_id()
        or public.is_supervisor_of(assignee_id)
      )
    )
  );

drop policy if exists "tasks_delete_admin_supervisor" on public.tasks;
drop policy if exists "tasks_delete_admin" on public.tasks;
create policy "tasks_delete_admin"
  on public.tasks for delete
  to authenticated
  using (public.current_employee_role() = 'admin');

-- PAYMENTS policies (Admin & Employee only; Supervisor has NO payments access)
drop policy if exists "payments_select_scoped" on public.payments;
create policy "payments_select_scoped"
  on public.payments for select
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or (
      public.current_employee_role() = 'employee'
      and employee_id = public.current_employee_id()
    )
  );

drop policy if exists "payments_insert_scoped" on public.payments;
create policy "payments_insert_scoped"
  on public.payments for insert
  to authenticated
  with check (
    public.current_employee_role() = 'admin'
    or (
      public.current_employee_role() = 'employee'
      and employee_id = public.current_employee_id()
      and type in ('reimbursement', 'task_payout')
    )
  );

drop policy if exists "payments_update_admin_supervisor" on public.payments;
drop policy if exists "payments_update_admin" on public.payments;
create policy "payments_update_admin"
  on public.payments for update
  to authenticated
  using (public.current_employee_role() = 'admin')
  with check (public.current_employee_role() = 'admin');

drop policy if exists "payments_delete_admin" on public.payments;
create policy "payments_delete_admin"
  on public.payments for delete
  to authenticated
  using (public.current_employee_role() = 'admin');

-- WORK SESSIONS & TASK TIME LOGS policies
alter table public.employee_work_sessions enable row level security;
alter table public.task_time_logs enable row level security;

drop policy if exists "work_sessions_select_scoped" on public.employee_work_sessions;
create policy "work_sessions_select_scoped"
  on public.employee_work_sessions for select
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or employee_id = public.current_employee_id()
    or (public.current_employee_role() = 'supervisor' and public.is_supervisor_of(employee_id))
  );

drop policy if exists "task_time_logs_select_scoped" on public.task_time_logs;
create policy "task_time_logs_select_scoped"
  on public.task_time_logs for select
  to authenticated
  using (
    public.current_employee_role() = 'admin'
    or employee_id = public.current_employee_id()
    or (public.current_employee_role() = 'supervisor' and public.is_supervisor_of(employee_id))
  );

-- TASK LINKS & ATTACHMENTS policies
alter table public.task_links enable row level security;
alter table public.task_attachments enable row level security;

drop policy if exists "task_links_select_scoped" on public.task_links;
create policy "task_links_select_scoped"
  on public.task_links for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or t.department = public.current_employee_department()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  );

drop policy if exists "task_links_write_scoped" on public.task_links;
create policy "task_links_write_scoped"
  on public.task_links for all
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  )
  with check (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  );

drop policy if exists "task_attachments_select_scoped" on public.task_attachments;
create policy "task_attachments_select_scoped"
  on public.task_attachments for select
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or t.department = public.current_employee_department()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  );

drop policy if exists "task_attachments_write_scoped" on public.task_attachments;
create policy "task_attachments_write_scoped"
  on public.task_attachments for all
  to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  )
  with check (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (
          public.current_employee_role() = 'admin'
          or t.assignee_id = public.current_employee_id()
          or public.is_supervisor_of(t.assignee_id)
        )
    )
  );

-- Supabase Storage bucket for uploaded task deliverables
insert into storage.buckets (id, name, public)
values ('task-attachments', 'task-attachments', false)
on conflict (id) do nothing;

drop policy if exists "task_attachments_bucket_select" on storage.objects;
create policy "task_attachments_bucket_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'task-attachments');

drop policy if exists "task_attachments_bucket_insert" on storage.objects;
create policy "task_attachments_bucket_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'task-attachments');

drop policy if exists "task_attachments_bucket_delete" on storage.objects;
create policy "task_attachments_bucket_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'task-attachments');

-- ----------------------------------------------------------------------------
-- 9. Atomic Workflow RPCs
-- ----------------------------------------------------------------------------
create or replace function public.approve_task_and_queue_payout(
  p_task_id uuid,
  p_trigger_payout boolean default true
)
returns public.tasks
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
  actor_id uuid := public.current_employee_id();
  v_task public.tasks;
begin
  if actor_role <> 'admin' then
    raise exception 'Only Admin can review and approve tasks.';
  end if;

  select * into v_task from public.tasks where id = p_task_id;
  if not found then
    raise exception 'Task not found.';
  end if;

  if v_task.status <> 'in_review' then
    raise exception 'Task must be submitted for review before Admin approval.';
  end if;

  update public.tasks
  set status = 'completed'
  where id = p_task_id
  returning * into v_task;

  if p_trigger_payout and v_task.payout_bonus > 0 then
    if not exists (
      select 1 from public.payments where related_task_id = v_task.id
    ) then
      insert into public.payments (
        employee_id,
        type,
        amount,
        period,
        description,
        related_task_id,
        status,
        requested_by_id,
        supervisor_approved_by_id
      ) values (
        v_task.assignee_id,
        'task_payout',
        v_task.payout_bonus,
        'Milestone',
        'Task completion payout: ' || v_task.title,
        v_task.id,
        'supervisor_approved',
        actor_id,
        actor_id
      );
    end if;
  end if;

  return v_task;
end;
$$;

create or replace function public.run_monthly_payroll(p_period text default 'Dec 2026')
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
  actor_id uuid := public.current_employee_id();
  inserted_count integer := 0;
begin
  if actor_role <> 'admin' then
    raise exception 'Only Admin can run monthly payroll.';
  end if;

  with inserted as (
    insert into public.payments (
      employee_id,
      type,
      amount,
      period,
      description,
      status,
      requested_by_id,
      supervisor_approved_by_id
    )
    select
      e.id,
      'salary',
      e.monthly_salary,
      p_period,
      'Monthly base compensation — ' || e.title,
      'supervisor_approved',
      actor_id,
      actor_id
    from public.employees e
    where e.role <> 'admin'
      and e.status = 'active'
      and e.monthly_salary > 0
      and not exists (
        select 1
        from public.payments p
        where p.employee_id = e.id
          and p.type = 'salary'
          and lower(p.period) = lower(p_period)
          and p.status <> 'rejected'
      )
    returning id
  )
  select count(*) into inserted_count from inserted;

  return inserted_count;
end;
$$;

grant execute on function public.approve_task_and_queue_payout(uuid, boolean) to authenticated;
grant execute on function public.run_monthly_payroll(text) to authenticated;

create or replace function public.process_payment_with_utr(
  p_payment_id uuid,
  p_utr_number text
)
returns public.payments
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_role public.app_role := public.current_employee_role();
  v_payment public.payments;
  v_emp public.employees;
  v_dest text;
begin
  if actor_role <> 'admin' then
    raise exception 'Only Admin can process payments and enter UTR numbers.';
  end if;

  if char_length(trim(coalesce(p_utr_number, ''))) < 6 then
    raise exception 'UTR number must be at least 6 characters.';
  end if;

  select * into v_payment from public.payments where id = p_payment_id;
  if not found then
    raise exception 'Payment record not found.';
  end if;

  if v_payment.status in ('paid', 'rejected') then
    raise exception 'Payment is already finalized.';
  end if;

  select * into v_emp from public.employees where id = v_payment.employee_id;
  v_dest := (case
    when v_emp.payout_mode = 'bank_transfer' then
      coalesce(v_emp.payout_bank_name, 'Bank') || ' · ••••' || right(coalesce(v_emp.payout_account_number, ''), 4)
    when v_emp.payout_mode = 'upi' then v_emp.payout_upi_id
    else v_emp.payout_handle
  end) || (case
    when v_emp.payout_mode <> 'upi' and nullif(trim(coalesce(v_emp.payout_upi_id, '')), '') is not null
      then ' · UPI: ' || trim(v_emp.payout_upi_id)
    else ''
  end);

  update public.payments
  set
    status = 'paid',
    utr_number = upper(trim(p_utr_number)),
    payout_mode_snapshot = v_emp.payout_mode,
    payout_destination_snapshot = coalesce(v_dest, 'External transfer'),
    paid_at = now()
  where id = p_payment_id
  returning * into v_payment;

  return v_payment;
end;
$$;

grant execute on function public.process_payment_with_utr(uuid, text) to authenticated;

create or replace function public.set_work_status(p_online boolean)
returns public.employees
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := public.current_employee_id();
  v_emp public.employees;
  v_open_log public.task_time_logs;
  v_secs integer;
begin
  if actor_id is null then
    raise exception 'Authenticated employee record not found.';
  end if;

  if public.current_employee_role() <> 'employee' then
    raise exception 'Login shift timer is only applicable to Employee accounts.';
  end if;

  if p_online then
    update public.employees
    set is_online = true, last_online_at = now()
    where id = actor_id
    returning * into v_emp;

    if not exists (
      select 1 from public.employee_work_sessions
      where employee_id = actor_id and ended_at is null
    ) then
      insert into public.employee_work_sessions (employee_id, work_date, started_at)
      values (actor_id, current_date, now());
    end if;
  else
    -- Stop any running task timer first
    select * into v_open_log
    from public.task_time_logs
    where employee_id = actor_id and stopped_at is null
    limit 1;

    if found then
      perform public.stop_task_timer(v_open_log.task_id);
    end if;

    update public.employee_work_sessions
    set
      ended_at = now(),
      duration_seconds = greatest(0, extract(epoch from (now() - started_at))::integer)
    where employee_id = actor_id and ended_at is null;

    update public.employees
    set is_online = false
    where id = actor_id
    returning * into v_emp;
  end if;

  return v_emp;
end;
$$;

create or replace function public.start_task_timer(p_task_id uuid)
returns public.task_time_logs
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := public.current_employee_id();
  v_emp public.employees;
  v_task public.tasks;
  v_open public.task_time_logs;
  v_log public.task_time_logs;
begin
  if actor_id is null then
    raise exception 'Authenticated employee record not found.';
  end if;

  if public.current_employee_role() <> 'employee' then
    raise exception 'Task timers are only applicable to Employee accounts.';
  end if;

  select * into v_emp from public.employees where id = actor_id;
  if not v_emp.is_online then
    raise exception 'Turn your status to Online before starting a task timer.';
  end if;

  select * into v_task from public.tasks where id = p_task_id;
  if not found or v_task.assignee_id <> actor_id then
    raise exception 'You can only run a timer on a task assigned to you.';
  end if;

  -- Close any previous open task timer cleanly
  select * into v_open
  from public.task_time_logs
  where employee_id = actor_id and stopped_at is null
  limit 1;

  if found then
    perform public.stop_task_timer(v_open.task_id);
  end if;

  if v_task.status = 'todo' then
    update public.tasks set status = 'in_progress' where id = p_task_id;
  end if;

  insert into public.task_time_logs (task_id, employee_id, started_at)
  values (p_task_id, actor_id, now())
  returning * into v_log;

  return v_log;
end;
$$;

create or replace function public.stop_task_timer(p_task_id uuid)
returns public.task_time_logs
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := public.current_employee_id();
  v_log public.task_time_logs;
  v_secs integer;
begin
  if actor_id is null then
    raise exception 'Authenticated employee record not found.';
  end if;

  select * into v_log
  from public.task_time_logs
  where task_id = p_task_id and employee_id = actor_id and stopped_at is null
  order by started_at desc
  limit 1;

  if not found then
    raise exception 'No running timer found for this task.';
  end if;

  v_secs := greatest(1, extract(epoch from (now() - v_log.started_at))::integer);

  update public.task_time_logs
  set stopped_at = now(), duration_seconds = v_secs
  where id = v_log.id
  returning * into v_log;

  update public.tasks
  set logged_hours = round((logged_hours + (v_secs::numeric / 3600.0))::numeric, 2)
  where id = p_task_id;

  return v_log;
end;
$$;

grant execute on function public.set_work_status(boolean) to authenticated;
grant execute on function public.start_task_timer(uuid) to authenticated;
grant execute on function public.stop_task_timer(uuid) to authenticated;

create or replace function public.record_portal_login()
returns public.employees
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := public.current_employee_id();
  v_emp public.employees;
begin
  if actor_id is null then
    raise exception 'Authenticated employee record not found.';
  end if;

  update public.employees
  set last_login_at = now()
  where id = actor_id
  returning * into v_emp;

  if v_emp.status = 'inactive' then
    raise exception 'This employee account is inactive. Contact your Operations Admin.';
  end if;

  return v_emp;
end;
$$;

create or replace function public.mark_password_changed()
returns public.employees
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := public.current_employee_id();
  v_emp public.employees;
begin
  if actor_id is null then
    raise exception 'Authenticated employee record not found.';
  end if;

  update public.employees
  set must_change_password = false
  where id = actor_id
  returning * into v_emp;

  return v_emp;
end;
$$;

grant execute on function public.record_portal_login() to authenticated;
grant execute on function public.mark_password_changed() to authenticated;

-- ----------------------------------------------------------------------------
-- 10. Seed Data (Idempotent — matches Webtune Digitals demo dataset)
-- ----------------------------------------------------------------------------
insert into public.employees (
  id, name, email, role, title, department, supervisor_id, status,
  monthly_salary, hourly_rate, joined_at, avatar_tone, location
) values
  ('10000000-0000-4000-8000-000000000001', 'Hemang Asthana', 'hemang@webtunedigitals.com', 'admin', 'Firm Owner', 'Leadership', null, 'active', 0, 0, '2022-03-14', 'from-[#e96bf2] to-[#8a5cf6]', 'Bengaluru, IN'),
  ('10000000-0000-4000-8000-000000000002', 'Meera Nair', 'meera@webtunedigitals.com', 'supervisor', 'Team Head — SEO & Content', 'SEO & Content', '10000000-0000-4000-8000-000000000001', 'active', 110000, 900, '2022-09-01', 'from-[#ff9a8b] via-[#f472d0] to-[#c26cf5]', 'Mumbai, IN'),
  ('10000000-0000-4000-8000-000000000003', 'Rohan Deshmukh', 'rohan@webtunedigitals.com', 'supervisor', 'Team Head — Web & CRO', 'Web & CRO', '10000000-0000-4000-8000-000000000001', 'active', 115000, 950, '2023-01-18', 'from-[#38a8f8] to-[#3ee0f5]', 'Pune, IN'),
  ('10000000-0000-4000-8000-000000000004', 'Ananya Verma', 'ananya@webtunedigitals.com', 'employee', 'Senior SEO Strategist', 'SEO & Content', '10000000-0000-4000-8000-000000000002', 'active', 75000, 650, '2023-06-12', 'from-orange-400 via-pink-500 to-fuchsia-500', 'Delhi NCR, IN'),
  ('10000000-0000-4000-8000-000000000005', 'Kabir Sharma', 'kabir@webtunedigitals.com', 'employee', 'Content & Keyword Specialist', 'SEO & Content', '10000000-0000-4000-8000-000000000002', 'active', 62000, 550, '2024-02-05', 'from-sky-400 to-blue-600', 'Jaipur, IN'),
  ('10000000-0000-4000-8000-000000000006', 'Diya Patel', 'diya@webtunedigitals.com', 'employee', 'Full-Stack Web Developer', 'Web & CRO', '10000000-0000-4000-8000-000000000003', 'active', 88000, 750, '2023-10-20', 'from-[#38a8f8] to-[#3ee0f5]', 'Ahmedabad, IN'),
  ('10000000-0000-4000-8000-000000000007', 'Vikram Joshi', 'vikram@webtunedigitals.com', 'employee', 'CRO & A/B Experimentation Lead', 'Web & CRO', '10000000-0000-4000-8000-000000000003', 'on_leave', 78000, 700, '2024-05-08', 'from-[#e96bf2] to-[#8a5cf6]', 'Hyderabad, IN'),
  ('10000000-0000-4000-8000-000000000008', 'Neha Kapoor', 'neha@webtunedigitals.com', 'employee', 'Paid Search Specialist', 'Paid Media', '10000000-0000-4000-8000-000000000002', 'active', 68000, 600, '2025-01-15', 'from-[#ff9a8b] via-[#f472d0] to-[#c26cf5]', 'Gurugram, IN')
on conflict (id) do nothing;

insert into public.tasks (
  id, task_code, title, description, department, assignee_id, created_by_id,
  priority, status, due_date, estimated_hours, logged_hours, payout_bonus
) values
  ('20000000-0000-4000-8000-000000000201', 'TSK-201', 'Cloudbolt Q4 Keyword Cluster Mapping', 'Audit 140 high-intent SaaS comparison keywords and deliver mapped content briefs for organic growth.', 'SEO & Content', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'high', 'in_review', '2026-12-16', 14, 13.5, 5000),
  ('20000000-0000-4000-8000-000000000202', 'TSK-202', 'Core Web Vitals CLS Optimization — Volt.AI', 'Eliminate hero font swap layout shifts and preload above-the-fold responsive imagery to reach < 0.04 CLS.', 'Web & CRO', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000003', 'urgent', 'in_progress', '2026-12-15', 12, 7, 6500),
  ('20000000-0000-4000-8000-000000000203', 'TSK-203', 'Technical SEO Schema Markup Rollout', 'Implement Product, FAQ, and Organization JSON-LD schema templates across 24 SaaS landing pages.', 'SEO & Content', '10000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000002', 'medium', 'todo', '2026-12-20', 10, 0, 3500),
  ('20000000-0000-4000-8000-000000000204', 'TSK-204', 'Pricing Page A/B Variant B Instrumentation', 'Wire conversion funnel events and checkout micro-copy variations for Densify enterprise tier.', 'Web & CRO', '10000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000003', 'high', 'in_review', '2026-12-14', 16, 15, 6000),
  ('20000000-0000-4000-8000-000000000205', 'TSK-205', 'Search Ads Negative Keyword Scrub', 'Eliminate low-converting broad match spend across North America SaaS campaigns and reallocate budget.', 'Paid Media', '10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', 'medium', 'completed', '2026-12-10', 8, 7.5, 3000),
  ('20000000-0000-4000-8000-000000000206', 'TSK-206', 'Interactive ROI Calculator Prototype', 'Build an accessible client-side conversion calculator component with shareable state for outbound sales.', 'Web & CRO', '10000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000001', 'high', 'todo', '2026-12-22', 18, 2, 8000),
  ('20000000-0000-4000-8000-000000000207', 'TSK-207', 'Competitor Backlink Gap Analysis', 'Identify top 40 authoritative SaaS editorial domains linking to competitors and draft outreach angles.', 'SEO & Content', '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'low', 'completed', '2026-12-08', 9, 9, 4000),
  ('20000000-0000-4000-8000-000000000208', 'TSK-208', 'SaaS Onboarding Funnel Audit Deck', 'Compile session recordings and friction points across trial signup steps for executive readout.', 'Web & CRO', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'medium', 'in_progress', '2026-12-18', 10, 5.5, 0)
on conflict (id) do nothing;

insert into public.payments (
  id, payment_code, employee_id, type, amount, period, description,
  related_task_id, status, requested_by_id, supervisor_approved_by_id, paid_at
) values
  ('30000000-0000-4000-8000-000000000401', 'PAY-401', '10000000-0000-4000-8000-000000000004', 'salary', 75000, 'Dec 2026', 'Monthly base compensation — Senior SEO Strategist', null, 'paid', '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', '2026-12-05T10:00:00Z'),
  ('30000000-0000-4000-8000-000000000402', 'PAY-402', '10000000-0000-4000-8000-000000000006', 'salary', 88000, 'Dec 2026', 'Monthly base compensation — Full-Stack Web Developer', null, 'paid', '10000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', '2026-12-05T10:00:00Z'),
  ('30000000-0000-4000-8000-000000000403', 'PAY-403', '10000000-0000-4000-8000-000000000008', 'task_payout', 3000, 'Milestone', 'Task completion payout: Search Ads Negative Keyword Scrub', '20000000-0000-4000-8000-000000000205', 'supervisor_approved', '10000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000002', null),
  ('30000000-0000-4000-8000-000000000404', 'PAY-404', '10000000-0000-4000-8000-000000000004', 'task_payout', 4000, 'Milestone', 'Task completion payout: Competitor Backlink Gap Analysis', '20000000-0000-4000-8000-000000000207', 'paid', '10000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', '2026-12-11T15:30:00Z'),
  ('30000000-0000-4000-8000-000000000405', 'PAY-405', '10000000-0000-4000-8000-000000000006', 'reimbursement', 2400, 'Dec 2026', 'BrowserStack & Lighthouse CI testing license renewal', null, 'pending', '10000000-0000-4000-8000-000000000006', null, null),
  ('30000000-0000-4000-8000-000000000406', 'PAY-406', '10000000-0000-4000-8000-000000000005', 'reimbursement', 1800, 'Dec 2026', 'Ahrefs keyword export credit top-up for Q4 audit', null, 'pending', '10000000-0000-4000-8000-000000000005', null, null),
  ('30000000-0000-4000-8000-000000000407', 'PAY-407', '10000000-0000-4000-8000-000000000007', 'bonus', 6000, 'Q4 2026', 'CRO uplift milestone bonus — Densify pricing experiment', '20000000-0000-4000-8000-000000000204', 'supervisor_approved', '10000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000003', null),
  ('30000000-0000-4000-8000-000000000408', 'PAY-408', '10000000-0000-4000-8000-000000000002', 'salary', 110000, 'Dec 2026', 'Monthly base compensation — Team Head (SEO & Content)', null, 'paid', '10000000-0000-4000-8000-000000000001', null, '2026-12-05T10:00:00Z')
on conflict (id) do nothing;
