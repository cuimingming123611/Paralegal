alter table public.lawyers
  add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, created_at, updated_at)
values ('lawyer-avatars', 'lawyer-avatars', true, now(), now())
on conflict (name) do update set public = true, updated_at = now();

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
    'avatarUrl', l.avatar_url,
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
  if v_profile ->> 'lawyerId' is null then
    return jsonb_build_object('ok', true, 'profile', null);
  end if;
  return jsonb_build_object('ok', true, 'profile', v_profile);
end;
$$;

create or replace function public.update_lawyer_avatar(
  p_openid text,
  p_avatar_url text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.users%rowtype;
  v_lawyer public.lawyers%rowtype;
begin
  select u.* into v_user from public.users u where u.openid = p_openid for update;
  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;
  if v_user.account_status <> 'active' then
    return jsonb_build_object('ok', false, 'errorCode', 'ACCOUNT_DISABLED');
  end if;
  select l.* into v_lawyer from public.lawyers l where l.user_id = v_user.id for update;
  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'PROFILE_NOT_FOUND');
  end if;
  update public.lawyers
  set avatar_url = nullif(trim(coalesce(p_avatar_url, '')), ''),
      updated_at = now()
  where id = v_lawyer.id;
  return jsonb_build_object('ok', true, 'avatarUrl', nullif(trim(coalesce(p_avatar_url, '')), ''));
end;
$$;

create or replace function public.resolve_entry(
  p_openid text,
  p_entry_code text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_channel public.channels%rowtype;
  v_lawyer public.lawyers%rowtype;
  v_user public.users%rowtype;
  v_session_id uuid;
  v_expires_at timestamptz;
begin
  select c.* into v_channel from public.channels c
  where c.entry_code = p_entry_code and c.status = 'active';
  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'ENTRY_UNAVAILABLE');
  end if;
  select l.* into v_lawyer from public.lawyers l where l.id = v_channel.lawyer_id;
  select u.* into v_user from public.users u where u.id = v_lawyer.user_id;
  if not found or v_lawyer.profile_status <> 'published' or v_user.account_status <> 'active' then
    return jsonb_build_object('ok', false, 'errorCode', 'ENTRY_UNAVAILABLE');
  end if;
  v_expires_at := now() + interval '30 minutes';
  insert into public.entry_sessions (openid, lawyer_id, channel_id, expires_at)
  values (p_openid, v_lawyer.id, v_channel.id, v_expires_at)
  returning id into v_session_id;
  return jsonb_build_object(
    'ok', true,
    'entrySessionId', v_session_id,
    'lawyer', jsonb_build_object(
      'lawyerCode', v_lawyer.id,
      'displayName', v_lawyer.display_name,
      'firmName', v_lawyer.firm_name,
      'city', v_lawyer.city,
      'practiceAreas', v_lawyer.practice_areas,
      'bio', v_lawyer.bio,
      'avatarUrl', v_lawyer.avatar_url,
      'verified', v_lawyer.verification_status = 'verified',
      'verificationLabel', case
        when v_lawyer.verification_status = 'verified' then 'verified'
        when v_lawyer.verification_status = 'pending' then 'pending_verification'
        else 'unverified' end,
      'intakeStatus', v_lawyer.intake_status,
      'enabledCaseTypes', v_lawyer.enabled_case_types
    ),
    'channel', jsonb_build_object(
      'channelId', v_channel.id,
      'name', v_channel.name,
      'kind', v_channel.kind
    )
  );
end;
$$;

revoke all on function public.update_lawyer_avatar(text, text) from public;
grant execute on function public.update_lawyer_avatar(text, text) to service_role;
revoke all on function public.resolve_entry(text, text) from public;
grant execute on function public.resolve_entry(text, text) to service_role;