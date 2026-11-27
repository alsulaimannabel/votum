-- Votum: Schema mit Row Level Security. Alles pro Nutzer isoliert.
create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  goal text not null default '',
  identity_statements jsonb not null default '[]'::jsonb,
  locale text not null default 'de' check (locale in ('de','en')),
  ai_consent boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habits (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null default 'build' check (type in ('build','break')),
  identity_id text,
  cue text not null default '',
  craving text not null default '',
  response text not null default '',
  reward text not null default '',
  two_minute_version text not null default '',
  stack_anchor text,
  implementation_intention text,
  schedule_days smallint[] not null default '{}',
  reminder_time text,
  location text,
  difficulty_level smallint not null default 2 check (difficulty_level between 1 and 5),
  paused boolean not null default false,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists habits_user_idx on public.habits(user_id);

create table if not exists public.habit_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  date date not null,
  status text not null check (status in ('done','missed','skipped')),
  note text,
  mood smallint check (mood between 1 and 5),
  created_at timestamptz not null default now(),
  unique (habit_id, date)
);
create index if not exists habit_logs_user_date_idx on public.habit_logs(user_id, date);

create table if not exists public.coach_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);
create index if not exists coach_conversations_user_idx on public.coach_conversations(user_id, created_at);

create table if not exists public.coach_memory (
  user_id uuid primary key references auth.users(id) on delete cascade,
  summary text not null default '',
  facts jsonb not null default '[]'::jsonb,
  obstacles jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.weekly_insights (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  week_start date not null,
  summary text not null,
  patterns jsonb not null default '[]'::jsonb,
  wins jsonb not null default '[]'::jsonb,
  lever text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id uuid not null references public.habits(id) on delete cascade,
  time text not null,
  enabled boolean not null default true
);

create table if not exists public.scorecard_entries (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  habit text not null,
  rating text not null check (rating in ('+','-','='))
);

-- Phase 2: Community (Architektur vorbereitet)
create table if not exists public.accountability_pairs (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  habit_id uuid references public.habits(id) on delete set null,
  contract_text text,
  status text not null default 'pending' check (status in ('pending','active','ended')),
  created_at timestamptz not null default now()
);

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text,
  starts_on date not null,
  ends_on date not null,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.challenge_members (
  challenge_id uuid references public.challenges(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

-- Monetarisierung
create table if not exists public.entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  premium boolean not null default false,
  source text,
  access_code text,
  updated_at timestamptz not null default now()
);

create table if not exists public.access_codes (
  code text primary key,
  max_uses int not null default 1,
  uses int not null default 0,
  expires_at timestamptz,
  note text
);

-- Nutzungszähler für KI (Rate Limit pro Nutzer, serverseitig)
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  fn text not null,
  count int not null default 0,
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  primary key (user_id, day, fn)
);

-- RLS
alter table public.profiles enable row level security;
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.coach_conversations enable row level security;
alter table public.coach_memory enable row level security;
alter table public.weekly_insights enable row level security;
alter table public.reminders enable row level security;
alter table public.scorecard_entries enable row level security;
alter table public.accountability_pairs enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.entitlements enable row level security;
alter table public.access_codes enable row level security;
alter table public.ai_usage enable row level security;

do $$
declare t text;
begin
  foreach t in array array['profiles','habits','habit_logs','coach_conversations','coach_memory','weekly_insights','reminders','scorecard_entries']
  loop
    execute format('drop policy if exists "%1$s_own" on public.%1$s', t);
    execute format('create policy "%1$s_own" on public.%1$s for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
  end loop;
end $$;

drop policy if exists "entitlements_read_own" on public.entitlements;
create policy "entitlements_read_own" on public.entitlements for select using (auth.uid() = user_id);

drop policy if exists "ai_usage_read_own" on public.ai_usage;
create policy "ai_usage_read_own" on public.ai_usage for select using (auth.uid() = user_id);

drop policy if exists "pairs_members" on public.accountability_pairs;
create policy "pairs_members" on public.accountability_pairs for all using (auth.uid() in (user_a, user_b)) with check (auth.uid() in (user_a, user_b));

drop policy if exists "challenges_visible" on public.challenges;
create policy "challenges_visible" on public.challenges for select using (is_public or owner_id = auth.uid() or exists (select 1 from public.challenge_members m where m.challenge_id = id and m.user_id = auth.uid()));
drop policy if exists "challenges_owner_write" on public.challenges;
create policy "challenges_owner_write" on public.challenges for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists "members_self" on public.challenge_members;
create policy "members_self" on public.challenge_members for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- access_codes: kein direkter Zugriff, nur über RPC
create or replace function public.redeem_access_code(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare c public.access_codes%rowtype;
begin
  if auth.uid() is null then return false; end if;
  select * into c from public.access_codes where code = p_code for update;
  if not found then return false; end if;
  if c.expires_at is not null and c.expires_at < now() then return false; end if;
  if c.uses >= c.max_uses then return false; end if;
  update public.access_codes set uses = uses + 1 where code = p_code;
  insert into public.entitlements (user_id, premium, source, access_code, updated_at)
  values (auth.uid(), true, 'access_code', p_code, now())
  on conflict (user_id) do update set premium = true, source = 'access_code', access_code = p_code, updated_at = now();
  return true;
end $$;
revoke all on function public.redeem_access_code(text) from public;
grant execute on function public.redeem_access_code(text) to authenticated;

-- updated_at Trigger
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
