create extension if not exists pgcrypto;

do $$ begin
  create type app_role as enum ('OWNER', 'ADMIN', 'SUB-ADMIN', 'USER');
exception
  when duplicate_object then null;
end $$;

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name app_role unique not null,
  description text not null,
  created_at timestamptz not null default now()
);

insert into public.roles (name, description) values
  ('OWNER', 'Full system authority'),
  ('ADMIN', 'Manages students, divisions and permitted users'),
  ('SUB-ADMIN', 'Manages only configured permissions'),
  ('USER', 'Views assignments and records attendance')
on conflict (name) do nothing;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role app_role not null default 'USER',
  suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role app_role not null,
  permission_key text not null,
  enabled boolean not null default false,
  unique(role, permission_key)
);

insert into public.role_permissions (role, permission_key, enabled) values
  ('OWNER','manage_students',true), ('OWNER','manage_divisions',true), ('OWNER','manage_users',true),
  ('OWNER','manage_attendance',true), ('OWNER','manage_backups',true), ('OWNER','manage_settings',true),
  ('OWNER','view_logs',true), ('ADMIN','manage_students',true), ('ADMIN','manage_divisions',true),
  ('ADMIN','manage_users',true), ('ADMIN','manage_attendance',true), ('ADMIN','manage_backups',true),
  ('ADMIN','view_logs',true), ('SUB-ADMIN','manage_students',true), ('SUB-ADMIN','manage_divisions',true),
  ('SUB-ADMIN','manage_attendance',true), ('SUB-ADMIN','manage_backups',true), ('SUB-ADMIN','view_logs',true),
  ('USER','manage_attendance',true), ('USER','view_history',true)
on conflict (role, permission_key) do update set enabled = excluded.enabled;

create table if not exists public.divisions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  active boolean not null default true,
  display_sequence integer not null check (display_sequence > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.divisions (code, name, display_sequence)
values ('A','Division A',1),('B','Division B',2),('C','Division C',3),
       ('D','Division D',4),('E','Division E',5),('F','Division F',6)
on conflict (code) do nothing;

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  student_id text not null,
  division_id uuid not null references public.divisions(id),
  roll_number integer not null check (roll_number > 0),
  name text not null,
  admission_date date not null default current_date,
  active boolean not null default true,
  display_sequence integer not null check (display_sequence > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(student_id),
  unique(division_id, roll_number)
);
create index if not exists students_division_sequence_idx on public.students(division_id, display_sequence);
create index if not exists students_name_idx on public.students using gin (to_tsvector('simple', name));

create table if not exists public.user_divisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  division_id uuid not null references public.divisions(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, division_id)
);

create table if not exists public.attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  division_id uuid not null references public.divisions(id),
  attendance_date date not null,
  recorded_by uuid not null references public.profiles(id),
  total_students integer not null check (total_students >= 0),
  present_students integer not null check (present_students >= 0),
  absent_students integer not null check (absent_students >= 0),
  attendance_percentage numeric(5,2) not null check (attendance_percentage between 0 and 100),
  created_at timestamptz not null default now(),
  corrected_at timestamptz,
  corrected_by uuid references public.profiles(id),
  correction_reason text,
  unique(division_id, attendance_date)
);

create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.attendance_sessions(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  snapshot_student_id text,
  snapshot_roll_number integer not null,
  snapshot_name text not null,
  snapshot_display_sequence integer not null,
  status text not null check (status in ('PRESENT','ABSENT')),
  created_at timestamptz not null default now()
);
create index if not exists attendance_records_session_idx on public.attendance_records(session_id);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  actor_name text,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  previous_data jsonb,
  new_data jsonb,
  description text,
  created_at timestamptz not null default now()
);
create index if not exists activity_logs_created_idx on public.activity_logs(created_at desc);

create table if not exists public.backup_history (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id),
  operation text not null check (operation in ('CREATE','RESTORE','VERIFY','SAFETY_BACKUP')),
  file_name text,
  file_location text,
  file_sha256 text,
  status text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create or replace function public.current_app_role()
returns app_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_app_role() = 'OWNER', false)
$$;

create or replace function public.has_permission(permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when public.is_owner() then true
    else exists (
      select 1 from public.role_permissions p
      where p.role = public.current_app_role() and p.permission_key = permission and p.enabled
    )
  end
$$;

alter table public.profiles enable row level security;
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.divisions enable row level security;
alter table public.students enable row level security;
alter table public.user_divisions enable row level security;
alter table public.attendance_sessions enable row level security;
alter table public.attendance_records enable row level security;
alter table public.activity_logs enable row level security;
alter table public.backup_history enable row level security;
alter table public.system_settings enable row level security;

create policy "profiles read accessible" on public.profiles for select using (
  id = auth.uid() or public.is_owner() or public.has_permission('manage_users')
);
create policy "owners manage profiles" on public.profiles for all using (public.is_owner())
  with check (public.is_owner());

create policy "roles read authenticated" on public.roles for select
  using (auth.uid() is not null);
create policy "owners manage role permissions" on public.role_permissions for all
  using (public.is_owner()) with check (public.is_owner());
create policy "authenticated read role permissions" on public.role_permissions for select
  using (auth.uid() is not null);

create policy "divisions read authenticated" on public.divisions for select
  using (auth.uid() is not null);
create policy "divisions mutate authorized" on public.divisions for all
  using (public.has_permission('manage_divisions'))
  with check (public.has_permission('manage_divisions'));

create policy "students read assigned or authorized" on public.students for select using (
  public.has_permission('manage_students') or exists (
    select 1 from public.user_divisions ud
    where ud.user_id = auth.uid() and ud.division_id = students.division_id
  )
);
create policy "students mutate authorized" on public.students for all
  using (public.has_permission('manage_students'))
  with check (public.has_permission('manage_students'));

create policy "assignments own or authorized" on public.user_divisions for select using (
  user_id = auth.uid() or public.has_permission('manage_users')
);
create policy "assignments mutate authorized" on public.user_divisions for all
  using (public.has_permission('manage_users'))
  with check (public.has_permission('manage_users'));

create policy "attendance sessions read" on public.attendance_sessions for select using (
  auth.uid() is not null
);
create policy "attendance sessions mutate" on public.attendance_sessions for all
  using (public.has_permission('manage_attendance'))
  with check (public.has_permission('manage_attendance'));
create policy "attendance records read" on public.attendance_records for select using (
  auth.uid() is not null
);
create policy "attendance records mutate" on public.attendance_records for all
  using (public.has_permission('manage_attendance'))
  with check (public.has_permission('manage_attendance'));

create policy "logs read authorized" on public.activity_logs for select
  using (public.is_owner() or public.has_permission('view_logs'));
create policy "logs insert authenticated" on public.activity_logs for insert
  with check (auth.uid() is not null);
create policy "logs immutable" on public.activity_logs for update using (false);
create policy "logs unremovable" on public.activity_logs for delete using (false);

create policy "backup authorized" on public.backup_history for all
  using (public.has_permission('manage_backups'))
  with check (public.has_permission('manage_backups'));
create policy "settings read authenticated" on public.system_settings for select
  using (auth.uid() is not null);
create policy "settings owner manage" on public.system_settings for all
  using (public.is_owner()) with check (public.is_owner());

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, email, full_name, role)
  values (new.id, coalesce(new.email,''), coalesce(new.raw_user_meta_data->>'full_name',''), 'USER')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_auth_user();
