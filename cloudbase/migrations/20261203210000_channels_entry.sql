create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  lawyer_id uuid not null references public.lawyers(id) on delete cascade,
  name text not null,
  kind text not null default 'custom'
    check (kind in ('official_account','video_channel','douyin','xiaohongshu','moments','wechat_group','offline','custom')),
  entry_code text not null unique,
  status text not null default 'active' check (status in ('active','disabled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_channels_lawyer_id on public.channels(lawyer_id);
create index if not exists idx_channels_entry_code on public.channels(entry_code);

create table if not exists public.entry_sessions (
  id uuid primary key default gen_random_uuid(),
  openid text not null,
  lawyer_id uuid not null references public.lawyers(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_entry_sessions_openid on public.entry_sessions(openid);
create index if not exists idx_entry_sessions_expires_at on public.entry_sessions(expires_at);

alter table public.channels enable row level security;
alter table public.entry_sessions enable row level security;

revoke all on public.channels from anon;
revoke all on public.channels from authenticated;
revoke all on public.entry_sessions from anon;
revoke all on public.entry_sessions from authenticated;
grant all on public.channels to service_role;
grant all on public.entry_sessions to service_role;

create or replace function public.create_lawyer_channel(
  p_openid text,
  p_name text,
  p_kind text default 'custom'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.users%rowtype;
  v_lawyer public.lawyers%rowtype;
  v_code text;
  v_channel public.channels%rowtype;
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
  if v_lawyer.profile_status <> 'published' then
    return jsonb_build_object('ok', false, 'errorCode', 'PROFILE_UNAVAILABLE');
  end if;
  if trim(coalesce(p_name, '')) = '' then
    return jsonb_build_object('ok', false, 'errorCode', 'INVALID_INPUT');
  end if;

  loop
    v_code := substr(encode(gen_random_bytes(8), 'hex'), 1, 12);
    exit when not exists (select 1 from public.channels c where c.entry_code = v_code);
  end loop;

  insert into public.channels (lawyer_id, name, kind, entry_code)
  values (v_lawyer.id, left(trim(p_name), 40), coalesce(p_kind, 'custom'), v_code)
  returning * into v_channel;

  return jsonb_build_object(
    'ok', true,
    'channel', jsonb_build_object(
      'channelId', v_channel.id,
      'name', v_channel.name,
      'kind', v_channel.kind,
      'shareCode', v_channel.entry_code,
      'status', v_channel.status,
      'createdAt', to_char(v_channel.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
    ),
    'sharePath', '/pages/public/lawyer-home/index?entryCode=' || v_channel.entry_code,
    'qrCodeAvailable', false
  );
end;
$$;

create or replace function public.list_lawyer_channels(p_openid text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user public.users%rowtype;
  v_channels jsonb;
begin
  select u.* into v_user from public.users u where u.openid = p_openid;
  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
    'channelId', c.id,
    'name', c.name,
    'kind', c.kind,
    'shareCode', c.entry_code,
    'status', c.status,
    'createdAt', to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  ) order by c.created_at desc), '[]'::jsonb)
  into v_channels
  from public.channels c
  join public.lawyers l on l.id = c.lawyer_id
  where l.user_id = v_user.id;

  return jsonb_build_object('ok', true, 'channels', v_channels);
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
  select c.* into v_channel
  from public.channels c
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

revoke all on function public.create_lawyer_channel(text, text, text) from public;
revoke all on function public.list_lawyer_channels(text) from public;
revoke all on function public.resolve_entry(text, text) from public;
grant execute on function public.create_lawyer_channel(text, text, text) to service_role;
grant execute on function public.list_lawyer_channels(text) to service_role;
grant execute on function public.resolve_entry(text, text) to service_role;