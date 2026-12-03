alter table public.users
  add column if not exists account_status text not null default 'active';

alter table public.users
  drop constraint if exists users_account_status_check;

alter table public.users
  add constraint users_account_status_check
  check (account_status in ('active', 'disabled'));

create table if not exists public.lawyers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  display_name text not null default '',
  firm_name text not null default '',
  city text not null default '',
  practice_areas text[] not null default '{}',
  bio text not null default '',
  contact_phone text,
  enabled_case_types text[] not null default '{}',
  profile_status text not null default 'draft'
    check (profile_status in ('draft', 'published', 'offline')),
  verification_status text not null default 'not_submitted'
    check (verification_status in ('not_submitted', 'pending', 'verified', 'rejected')),
  verification_reason text,
  intake_status text not null default 'open'
    check (intake_status in ('open', 'paused')),
  profile_published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.users
  drop constraint if exists users_lawyer_id_fkey;

alter table public.users
  add constraint users_lawyer_id_fkey
  foreign key (lawyer_id) references public.lawyers(id) on delete set null;

create index if not exists idx_lawyers_profile_status on public.lawyers(profile_status);
create index if not exists idx_lawyers_verification_status on public.lawyers(verification_status);

alter table public.lawyers enable row level security;

revoke all on public.lawyers from anon;
revoke all on public.lawyers from authenticated;
grant all on public.lawyers to service_role;

create or replace function public.get_lawyer_profile(p_openid text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile jsonb;
begin
  select jsonb_build_object(
    'lawyerId', l.id,
    'displayName', l.display_name,
    'firmName', l.firm_name,
    'city', l.city,
    'practiceAreas', l.practice_areas,
    'bio', l.bio,
    'contactPhone', l.contact_phone,
    'accountStatus', u.account_status,
    'verificationStatus', l.verification_status,
    'profileStatus', l.profile_status,
    'intakeStatus', l.intake_status,
    'enabledCaseTypes', l.enabled_case_types,
    'publishedAt', case when l.profile_published_at is null then null
      else to_char(l.profile_published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  )
  into v_profile
  from public.users u
  left join public.lawyers l on l.user_id = u.id
  where u.openid = p_openid;

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;

  return jsonb_build_object('ok', true, 'profile', v_profile);
end;
$$;

create or replace function public.save_lawyer_profile(
  p_openid text,
  p_display_name text,
  p_firm_name text,
  p_city text,
  p_practice_areas text[],
  p_bio text,
  p_contact_phone text,
  p_enabled_case_types text[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_account_status text;
  v_lawyer_id uuid;
  v_profile jsonb;
begin
  select u.id, u.account_status
  into v_user_id, v_account_status
  from public.users u
  where u.openid = p_openid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;

  if v_account_status <> 'active' then
    return jsonb_build_object('ok', false, 'errorCode', 'ACCOUNT_DISABLED');
  end if;

  insert into public.lawyers (
    user_id,
    display_name,
    firm_name,
    city,
    practice_areas,
    bio,
    contact_phone,
    enabled_case_types
  )
  values (
    v_user_id,
    coalesce(p_display_name, ''),
    coalesce(p_firm_name, ''),
    coalesce(p_city, ''),
    coalesce(p_practice_areas, '{}'),
    coalesce(p_bio, ''),
    nullif(trim(coalesce(p_contact_phone, '')), ''),
    coalesce(p_enabled_case_types, '{}')
  )
  on conflict (user_id) do update
    set display_name = excluded.display_name,
        firm_name = excluded.firm_name,
        city = excluded.city,
        practice_areas = excluded.practice_areas,
        bio = excluded.bio,
        contact_phone = excluded.contact_phone,
        enabled_case_types = excluded.enabled_case_types,
        updated_at = now()
  returning id into v_lawyer_id;

  update public.users
  set role = 'lawyer',
      lawyer_id = v_lawyer_id,
      updated_at = now()
  where id = v_user_id;

  select jsonb_build_object(
    'lawyerId', l.id,
    'displayName', l.display_name,
    'firmName', l.firm_name,
    'city', l.city,
    'practiceAreas', l.practice_areas,
    'bio', l.bio,
    'contactPhone', l.contact_phone,
    'accountStatus', u.account_status,
    'verificationStatus', l.verification_status,
    'profileStatus', l.profile_status,
    'intakeStatus', l.intake_status,
    'enabledCaseTypes', l.enabled_case_types,
    'publishedAt', case when l.profile_published_at is null then null
      else to_char(l.profile_published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  )
  into v_profile
  from public.lawyers l
  join public.users u on u.id = l.user_id
  where l.id = v_lawyer_id;

  return jsonb_build_object('ok', true, 'profile', v_profile);
end;
$$;

create or replace function public.publish_lawyer_profile(p_openid text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_account_status text;
  v_lawyer public.lawyers%rowtype;
  v_missing text[];
  v_published_at timestamptz;
begin
  select u.id, u.account_status
  into v_user_id, v_account_status
  from public.users u
  where u.openid = p_openid
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;

  if v_account_status <> 'active' then
    return jsonb_build_object('ok', false, 'errorCode', 'ACCOUNT_DISABLED');
  end if;

  select l.*
  into v_lawyer
  from public.lawyers l
  where l.user_id = v_user_id
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'PROFILE_NOT_FOUND');
  end if;

  v_missing := array_remove(array[
    case when trim(coalesce(v_lawyer.display_name, '')) = '' then 'displayName' end,
    case when trim(coalesce(v_lawyer.firm_name, '')) = '' then 'firmName' end,
    case when trim(coalesce(v_lawyer.city, '')) = '' then 'city' end,
    case when coalesce(array_length(v_lawyer.practice_areas, 1), 0) = 0 then 'practiceAreas' end,
    case when trim(coalesce(v_lawyer.bio, '')) = '' then 'bio' end,
    case when coalesce(array_length(v_lawyer.enabled_case_types, 1), 0) = 0 then 'enabledCaseTypes' end
  ], null);

  if coalesce(array_length(v_missing, 1), 0) > 0 then
    return jsonb_build_object(
      'ok', false,
      'errorCode', 'PROFILE_INCOMPLETE',
      'missingFields', to_jsonb(v_missing)
    );
  end if;

  v_published_at := case
    when v_lawyer.profile_status = 'published' then coalesce(v_lawyer.profile_published_at, now())
    else now()
  end;

  update public.lawyers
  set profile_status = 'published',
      profile_published_at = v_published_at,
      updated_at = now()
  where id = v_lawyer.id;

  return jsonb_build_object(
    'ok', true,
    'profileStatus', 'published',
    'publishedAt', to_char(v_published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
    'verificationStatus', v_lawyer.verification_status,
    'verifiedBadge', v_lawyer.verification_status = 'verified'
  );
end;
$$;

revoke all on function public.get_lawyer_profile(text) from public;
revoke all on function public.save_lawyer_profile(text, text, text, text, text[], text, text, text[]) from public;
revoke all on function public.publish_lawyer_profile(text) from public;

grant execute on function public.get_lawyer_profile(text) to service_role;
grant execute on function public.save_lawyer_profile(text, text, text, text, text[], text, text, text[]) to service_role;
grant execute on function public.publish_lawyer_profile(text) to service_role;

comment on table public.lawyers is '律师主页资料与发布状态；认证状态不阻塞发布。';