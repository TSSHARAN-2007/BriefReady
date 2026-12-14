-- Organization workspaces with member-only project access.
-- Additive migration: existing saved analyses remain private to their owners.

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code_hash text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table if not exists public.organization_join_attempts (
  user_id uuid not null references auth.users(id) on delete cascade,
  attempted_at timestamptz not null default now()
);
alter table public.organization_join_attempts enable row level security;
revoke all on public.organization_join_attempts from anon, authenticated;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  owner_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists projects_org_updated_idx on public.projects(organization_id, updated_at desc);

alter table public.saved_analyses add column if not exists project_id uuid references public.projects(id) on delete set null;
create index if not exists saved_analyses_project_updated_idx on public.saved_analyses(project_id, updated_at desc);

create or replace function public.is_organization_member(p_org_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_members m where m.organization_id = p_org_id and m.user_id = (select auth.uid()));
$$;

create or replace function public.can_access_project(p_project_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
    where p.id = p_project_id and (
      p.owner_id = (select auth.uid())
      or (p.organization_id is not null and public.is_organization_member(p.organization_id))
    )
  );
$$;

create or replace function public.create_organization(p_name text)
returns table (organization_id uuid, organization_name text, invite_code text)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_i integer;
  v_id uuid;
begin
  if v_user is null then raise exception 'Sign in to create an organization.'; end if;
  if char_length(trim(p_name)) not between 2 and 80 then raise exception 'Organization names must be 2 to 80 characters.'; end if;
  for v_i in 1..12 loop
    v_code := '';
    for j in 1..6 loop
      v_code := v_code || substr(v_alphabet, (get_byte(extensions.gen_random_bytes(1), 0) % length(v_alphabet)) + 1, 1);
    end loop;
    if not exists (select 1 from public.organizations o where o.invite_code_hash = encode(extensions.digest(v_code, 'sha256'), 'hex')) then
      insert into public.organizations(name, owner_id, invite_code_hash)
      values (trim(p_name), v_user, encode(extensions.digest(v_code, 'sha256'), 'hex')) returning id into v_id;
      insert into public.organization_members(organization_id, user_id, role) values (v_id, v_user, 'admin');
      return query select v_id, trim(p_name), v_code;
      return;
    end if;
  end loop;
  raise exception 'Could not generate a unique organization code. Try again.';
end;
$$;

create or replace function public.join_organization(p_code text)
returns table (organization_id uuid, organization_name text)
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_org public.organizations%rowtype;
  v_count integer;
  v_hash text;
begin
  if v_user is null then raise exception 'Sign in to join an organization.'; end if;
  delete from public.organization_join_attempts where user_id = v_user and attempted_at < now() - interval '15 minutes';
  if (select count(*) from public.organization_join_attempts a where a.user_id = v_user and a.attempted_at > now() - interval '15 minutes') >= 10 then
    raise exception 'Too many code attempts. Please wait 15 minutes and try again.';
  end if;
  insert into public.organization_join_attempts(user_id) values (v_user);
  v_hash := encode(extensions.digest(upper(trim(p_code)), 'sha256'), 'hex');
  select * into v_org from public.organizations o where o.invite_code_hash = v_hash for update;
  if not found then raise exception 'That organization code is invalid.'; end if;
  if exists (select 1 from public.organization_members m where m.organization_id = v_org.id and m.user_id = v_user) then
    return query select v_org.id, v_org.name; return;
  end if;
  select count(*) into v_count from public.organization_members m where m.organization_id = v_org.id;
  if v_count >= 25 then raise exception 'This organization already has the maximum of 25 members.'; end if;
  insert into public.organization_members(organization_id, user_id, role) values (v_org.id, v_user, 'member');
  return query select v_org.id, v_org.name;
end;
$$;

create or replace function public.my_organizations()
returns table (id uuid, name text, role text, member_count bigint)
language sql stable security definer set search_path = '' as $$
  select o.id, o.name, m.role,
         (select count(*) from public.organization_members all_m where all_m.organization_id = o.id)
  from public.organizations o join public.organization_members m on m.organization_id = o.id
  where m.user_id = (select auth.uid()) order by o.created_at desc;
$$;

create or replace function public.create_project(p_organization_id uuid, p_name text)
returns public.projects language plpgsql security definer set search_path = '' as $$
declare v_project public.projects%rowtype; v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'Sign in to save a project.'; end if;
  if char_length(trim(p_name)) not between 1 and 100 then raise exception 'Project names must be 1 to 100 characters.'; end if;
  if p_organization_id is not null and not public.is_organization_member(p_organization_id) then raise exception 'You are not a member of that organization.'; end if;
  insert into public.projects(name, owner_id, organization_id) values (trim(p_name), v_user, p_organization_id) returning * into v_project;
  return v_project;
end;
$$;

create or replace function public.my_projects(p_organization_id uuid default null)
returns table (id uuid, name text, organization_id uuid, owner_id uuid, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.organization_id, p.owner_id, p.updated_at
  from public.projects p
  where (p_organization_id is null and p.organization_id is null and p.owner_id = (select auth.uid()))
     or (p_organization_id is not null and p.organization_id = p_organization_id and public.is_organization_member(p_organization_id))
  order by p.updated_at desc;
$$;

create or replace function public.rename_project(p_project_id uuid, p_name text)
returns public.projects language plpgsql security definer set search_path = '' as $$
declare v_project public.projects%rowtype;
begin
  if char_length(trim(p_name)) not between 1 and 100 then raise exception 'Project names must be 1 to 100 characters.'; end if;
  if not public.can_access_project(p_project_id) then raise exception 'You do not have access to this project.'; end if;
  update public.projects p set name = trim(p_name), updated_at = now() where p.id = p_project_id returning * into v_project;
  return v_project;
end;
$$;

create or replace function public.save_project_analysis(
  p_analysis_id text, p_title text, p_analysis jsonb, p_chat_messages jsonb, p_project_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); v_existing public.saved_analyses%rowtype;
begin
  if v_user is null then raise exception 'Sign in to save this brief.'; end if;
  if p_project_id is not null and not public.can_access_project(p_project_id) then raise exception 'You do not have access to the selected project.'; end if;
  select * into v_existing from public.saved_analyses s where s.analysis_id = p_analysis_id for update;
  if found then
    if v_existing.user_id <> v_user and (v_existing.project_id is null or v_existing.project_id <> p_project_id or not public.can_access_project(v_existing.project_id)) then
      raise exception 'This brief belongs to another workspace.';
    end if;
    update public.saved_analyses s set title = p_title, analysis = p_analysis, chat_messages = coalesce(p_chat_messages, '[]'::jsonb), project_id = p_project_id, updated_at = now()
    where s.analysis_id = p_analysis_id;
  else
    insert into public.saved_analyses(user_id, analysis_id, title, analysis, chat_messages, project_id)
    values (v_user, p_analysis_id, p_title, p_analysis, coalesce(p_chat_messages, '[]'::jsonb), p_project_id);
  end if;
end;
$$;

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.projects enable row level security;
revoke all on public.organizations, public.organization_members, public.projects from anon;
revoke all on public.organizations, public.organization_members, public.projects from authenticated;
grant select (id, name, owner_id, created_at) on public.organizations to authenticated;
grant select on public.organization_members, public.projects to authenticated;

drop policy if exists "Organization members can read their organization" on public.organizations;
create policy "Organization members can read their organization" on public.organizations for select to authenticated using (public.is_organization_member(id));
drop policy if exists "Members can view their organization roster" on public.organization_members;
create policy "Members can view their organization roster" on public.organization_members for select to authenticated using (public.is_organization_member(organization_id));
drop policy if exists "Project owners and organization members can view projects" on public.projects;
create policy "Project owners and organization members can view projects" on public.projects for select to authenticated using (public.can_access_project(id));

drop policy if exists "Users can read their saved analyses" on public.saved_analyses;
drop policy if exists "Users can insert their saved analyses" on public.saved_analyses;
drop policy if exists "Users can update their saved analyses" on public.saved_analyses;
drop policy if exists "Users can delete their saved analyses" on public.saved_analyses;
drop policy if exists "Users can read their own saved analyses" on public.saved_analyses;
drop policy if exists "Users can save their own analyses" on public.saved_analyses;
drop policy if exists "Users can update their own analyses" on public.saved_analyses;
drop policy if exists "Users can delete their own analyses" on public.saved_analyses;
create policy "Owners and project members can read saved analyses" on public.saved_analyses for select to authenticated using (user_id = (select auth.uid()) or public.can_access_project(project_id));
create policy "Owners can insert saved analyses" on public.saved_analyses for insert to authenticated with check (user_id = (select auth.uid()) and (project_id is null or public.can_access_project(project_id)));
create policy "Owners and project members can update saved analyses" on public.saved_analyses for update to authenticated using (user_id = (select auth.uid()) or public.can_access_project(project_id)) with check (user_id = (select auth.uid()) or public.can_access_project(project_id));
create policy "Owners can delete saved analyses" on public.saved_analyses for delete to authenticated using (user_id = (select auth.uid()));
revoke insert, update on public.saved_analyses from authenticated;
grant select, delete on public.saved_analyses to authenticated;

revoke all on function public.is_organization_member(uuid) from public, anon;
revoke all on function public.can_access_project(uuid) from public, anon;
grant execute on function public.is_organization_member(uuid) to authenticated;
grant execute on function public.can_access_project(uuid) to authenticated;
revoke all on function public.create_organization(text) from public, anon;
revoke all on function public.join_organization(text) from public, anon;
revoke all on function public.my_organizations() from public, anon;
revoke all on function public.create_project(uuid, text) from public, anon;
revoke all on function public.my_projects(uuid) from public, anon;
revoke all on function public.rename_project(uuid, text) from public, anon;
revoke all on function public.save_project_analysis(text, text, jsonb, jsonb, uuid) from public, anon;
grant execute on function public.create_organization(text), public.join_organization(text), public.my_organizations(), public.create_project(uuid, text), public.my_projects(uuid), public.rename_project(uuid, text), public.save_project_analysis(text, text, jsonb, jsonb, uuid) to authenticated;

