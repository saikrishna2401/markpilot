-- MarkPilot initial database schema
-- Enforces strict ownership via RLS and composite (subject_id, user_id) foreign keys.

create extension if not exists "pgcrypto";

-- Helper: maintain updated_at timestamps
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 1. profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  avatar_url text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 2. user_settings
create table if not exists public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  target_average numeric(5, 2) not null default 24.00
    check (target_average >= 0 and target_average <= 30),
  whole_marks_only boolean not null default false,
  theme text not null default 'system'
    check (theme in ('light', 'dark', 'system')),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger trg_user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- 3. subjects
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null
    check (char_length(btrim(name)) between 1 and 120),
  normalized_name text generated always as (lower(btrim(name))) stored,
  target_score numeric(5, 2) not null default 24.00
    check (target_score >= 0 and target_score <= 30),
  notes text not null default ''
    check (char_length(notes) <= 1000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint subjects_unique_name_per_user unique (user_id, normalized_name),
  constraint subjects_id_user_unique unique (id, user_id)
);

create index if not exists idx_subjects_user_created
  on public.subjects (user_id, created_at desc);

create trigger trg_subjects_updated_at
  before update on public.subjects
  for each row execute function public.set_updated_at();

-- 4. marks (raw written exam 0..30, assignment 0..5, quiz 0..10; NULL = not entered)
create table if not exists public.marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null,
  mid_number smallint not null check (mid_number in (1, 2)),
  written_exam numeric(4, 1)
    check (written_exam is null or (written_exam >= 0 and written_exam <= 30 and mod(written_exam, 1) = 0)),
  assignment numeric(3, 1)
    check (assignment is null or (assignment >= 0 and assignment <= 5 and mod(assignment * 2, 1) = 0)),
  quiz numeric(3, 1)
    check (quiz is null or (quiz >= 0 and quiz <= 10 and mod(quiz * 2, 1) = 0)),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint marks_subject_owner_fk foreign key (subject_id, user_id)
    references public.subjects (id, user_id) on delete cascade,
  constraint marks_subject_mid_unique unique (subject_id, mid_number)
);

create index if not exists idx_marks_user_subject
  on public.marks (user_id, subject_id);

create trigger trg_marks_updated_at
  before update on public.marks
  for each row execute function public.set_updated_at();

-- 5. marks_snapshots (progress over time)
create table if not exists public.marks_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid not null,
  mid1_total numeric(5, 2) check (mid1_total is null or (mid1_total >= 0 and mid1_total <= 30)),
  mid2_total numeric(5, 2) check (mid2_total is null or (mid2_total >= 0 and mid2_total <= 30)),
  final_score numeric(5, 2) check (final_score is null or (final_score >= 0 and final_score <= 30)),
  is_provisional boolean not null default false,
  status text not null default 'incomplete'
    check (status in ('incomplete', 'already-secured', 'achievable', 'high-effort', 'not-achievable', 'completed')),
  engine_version text not null default '1.0.0',
  recorded_at timestamptz not null default timezone('utc', now()),
  constraint marks_snapshots_subject_owner_fk foreign key (subject_id, user_id)
    references public.subjects (id, user_id) on delete cascade
);

create index if not exists idx_marks_snapshots_user_time
  on public.marks_snapshots (user_id, recorded_at desc);

create index if not exists idx_marks_snapshots_subject_time
  on public.marks_snapshots (subject_id, recorded_at desc);

-- 6. calculations (saved explicitly by the user; subject_id optional for target-only)
create table if not exists public.calculations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid,
  mode text not null check (mode in ('known-mid1', 'target-only')),
  label text not null default '' check (char_length(label) <= 120),
  target_score numeric(5, 2) not null check (target_score >= 0 and target_score <= 30),
  status text not null check (status in (
    'already-secured',
    'achievable',
    'high-effort',
    'not-achievable',
    'feasible',
    'no-feasible-combinations'
  )),
  inputs jsonb not null,
  result_snapshot jsonb not null,
  engine_version text not null default '1.0.0',
  created_at timestamptz not null default timezone('utc', now()),
  constraint calculations_subject_owner_fk foreign key (subject_id, user_id)
    references public.subjects (id, user_id) on delete set null (subject_id)
);

create index if not exists idx_calculations_user_created
  on public.calculations (user_id, created_at desc);

create index if not exists idx_calculations_user_subject
  on public.calculations (user_id, subject_id, created_at desc);

create index if not exists idx_calculations_user_mode_status
  on public.calculations (user_id, mode, status);

-- 7. notifications (deduplicated by user_id + event_key)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_id uuid,
  event_key text not null check (char_length(btrim(event_key)) between 1 and 200),
  kind text not null check (kind in ('status-change', 'final-completed')),
  title text not null check (char_length(title) <= 160),
  body text not null check (char_length(body) <= 500),
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  constraint notifications_unique_event unique (user_id, event_key),
  constraint notifications_subject_owner_fk foreign key (subject_id, user_id)
    references public.subjects (id, user_id) on delete set null (subject_id)
);

create index if not exists idx_notifications_user_unread
  on public.notifications (user_id, read_at, created_at desc);

-- Idempotent profile & settings creation on signup (email/password or OAuth)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, ''), '@', 1),
    'Student'
  );

  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    v_name,
    coalesce(new.email, ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end,
        avatar_url = coalesce(public.profiles.avatar_url, excluded.avatar_url);

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Enable Row Level Security on every user-owned table
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.subjects enable row level security;
alter table public.marks enable row level security;
alter table public.marks_snapshots enable row level security;
alter table public.calculations enable row level security;
alter table public.notifications enable row level security;

-- profiles policies
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

-- user_settings policies
create policy "settings_select_own" on public.user_settings
  for select using (auth.uid() = user_id);
create policy "settings_insert_own" on public.user_settings
  for insert with check (auth.uid() = user_id);
create policy "settings_update_own" on public.user_settings
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "settings_delete_own" on public.user_settings
  for delete using (auth.uid() = user_id);

-- subjects policies
create policy "subjects_select_own" on public.subjects
  for select using (auth.uid() = user_id);
create policy "subjects_insert_own" on public.subjects
  for insert with check (auth.uid() = user_id);
create policy "subjects_update_own" on public.subjects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "subjects_delete_own" on public.subjects
  for delete using (auth.uid() = user_id);

-- marks policies
create policy "marks_select_own" on public.marks
  for select using (auth.uid() = user_id);
create policy "marks_insert_own" on public.marks
  for insert with check (auth.uid() = user_id);
create policy "marks_update_own" on public.marks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "marks_delete_own" on public.marks
  for delete using (auth.uid() = user_id);

-- marks_snapshots policies
create policy "snapshots_select_own" on public.marks_snapshots
  for select using (auth.uid() = user_id);
create policy "snapshots_insert_own" on public.marks_snapshots
  for insert with check (auth.uid() = user_id);
create policy "snapshots_update_own" on public.marks_snapshots
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "snapshots_delete_own" on public.marks_snapshots
  for delete using (auth.uid() = user_id);

-- calculations policies
create policy "calculations_select_own" on public.calculations
  for select using (auth.uid() = user_id);
create policy "calculations_insert_own" on public.calculations
  for insert with check (auth.uid() = user_id);
create policy "calculations_update_own" on public.calculations
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "calculations_delete_own" on public.calculations
  for delete using (auth.uid() = user_id);

-- notifications policies
create policy "notifications_select_own" on public.notifications
  for select using (auth.uid() = user_id);
create policy "notifications_insert_own" on public.notifications
  for insert with check (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_delete_own" on public.notifications
  for delete using (auth.uid() = user_id);

-- Atomic RPC to save a subject's Mid-1 and/or Mid-2 marks + snapshot + optional notification
create or replace function public.save_subject_marks_tx(
  p_subject_id uuid,
  p_mid1_written numeric,
  p_mid1_assignment numeric,
  p_mid1_quiz numeric,
  p_mid2_written numeric,
  p_mid2_assignment numeric,
  p_mid2_quiz numeric,
  p_snapshot_mid1_total numeric,
  p_snapshot_mid2_total numeric,
  p_snapshot_final_score numeric,
  p_snapshot_is_provisional boolean,
  p_snapshot_status text,
  p_engine_version text,
  p_notification_event_key text default null,
  p_notification_kind text default null,
  p_notification_title text default null,
  p_notification_body text default null
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not exists (select 1 from public.subjects where id = p_subject_id and user_id = v_uid) then
    raise exception 'Subject not found' using errcode = '42501';
  end if;

  insert into public.marks (user_id, subject_id, mid_number, written_exam, assignment, quiz)
  values (v_uid, p_subject_id, 1, p_mid1_written, p_mid1_assignment, p_mid1_quiz)
  on conflict (subject_id, mid_number) do update
    set written_exam = excluded.written_exam,
        assignment = excluded.assignment,
        quiz = excluded.quiz,
        updated_at = timezone('utc', now());

  insert into public.marks (user_id, subject_id, mid_number, written_exam, assignment, quiz)
  values (v_uid, p_subject_id, 2, p_mid2_written, p_mid2_assignment, p_mid2_quiz)
  on conflict (subject_id, mid_number) do update
    set written_exam = excluded.written_exam,
        assignment = excluded.assignment,
        quiz = excluded.quiz,
        updated_at = timezone('utc', now());

  insert into public.marks_snapshots (
    user_id, subject_id, mid1_total, mid2_total, final_score,
    is_provisional, status, engine_version
  ) values (
    v_uid, p_subject_id, p_snapshot_mid1_total, p_snapshot_mid2_total, p_snapshot_final_score,
    p_snapshot_is_provisional, p_snapshot_status, p_engine_version
  );

  if p_notification_event_key is not null and p_notification_title is not null then
    insert into public.notifications (user_id, subject_id, event_key, kind, title, body)
    values (
      v_uid, p_subject_id, p_notification_event_key,
      coalesce(p_notification_kind, 'status-change'),
      p_notification_title, coalesce(p_notification_body, '')
    )
    on conflict (user_id, event_key) do nothing;
  end if;
end;
$$;
