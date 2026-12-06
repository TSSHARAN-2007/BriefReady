-- BriefReady private analysis history
-- Apply once in the Supabase SQL Editor for the BriefReady project.

create table if not exists public.saved_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  analysis_id text unique not null,
  title text not null,
  analysis jsonb not null,
  chat_messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists saved_analyses_user_updated_idx
  on public.saved_analyses (user_id, updated_at desc);

alter table public.saved_analyses enable row level security;
revoke all on public.saved_analyses from anon;
grant select, insert, update, delete on public.saved_analyses to authenticated;

drop policy if exists "Users can read their saved analyses" on public.saved_analyses;
create policy "Users can read their saved analyses"
  on public.saved_analyses for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their saved analyses" on public.saved_analyses;
create policy "Users can insert their saved analyses"
  on public.saved_analyses for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their saved analyses" on public.saved_analyses;
create policy "Users can update their saved analyses"
  on public.saved_analyses for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their saved analyses" on public.saved_analyses;
create policy "Users can delete their saved analyses"
  on public.saved_analyses for delete to authenticated
  using ((select auth.uid()) = user_id);
