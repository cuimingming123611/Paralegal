create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  actor_type text not null check (actor_type in ('client','lawyer','admin','system')),
  actor_id text not null default 'system',
  action text not null,
  target_type text not null,
  target_id text not null,
  before_state jsonb,
  after_state jsonb,
  reason text,
  request_id text not null default gen_random_uuid()::text,
  result text not null check (result in ('success','denied','failed'))
);

create index if not exists idx_audit_logs_target on public.audit_logs(target_type, target_id);
create index if not exists idx_audit_logs_occurred_at on public.audit_logs(occurred_at desc);

create table if not exists public.access_events (
  id uuid primary key default gen_random_uuid(),
  entry_session_id uuid not null references public.entry_sessions(id) on delete cascade,
  event_name text not null check (event_name in ('professional_page_view','channel_page_view','case_type_click')),
  case_type text,
  occurred_at timestamptz not null default now()
);

create unique index if not exists uq_access_events_session_event
  on public.access_events(entry_session_id, event_name, coalesce(case_type, ''));

alter table public.audit_logs enable row level security;
alter table public.access_events enable row level security;

revoke all on public.audit_logs from anon;
revoke all on public.audit_logs from authenticated;
revoke all on public.access_events from anon;
revoke all on public.access_events from authenticated;
grant all on public.audit_logs to service_role;
grant all on public.access_events to service_role;

create or replace function public.audit_lawyer_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and (
    old.profile_status is distinct from new.profile_status or
    old.verification_status is distinct from new.verification_status or
    old.intake_status is distinct from new.intake_status
  ) then
    insert into public.audit_logs (
      actor_type, actor_id, action, target_type, target_id,
      before_state, after_state, result
    ) values (
      'system', 'database-trigger',
      case
        when old.profile_status is distinct from new.profile_status then 'lawyer.profile_status_changed'
        when old.verification_status is distinct from new.verification_status then 'lawyer.verification_status_changed'
        else 'lawyer.intake_status_changed'
      end,
      'lawyer', new.id::text,
      jsonb_build_object(
        'profileStatus', old.profile_status,
        'verificationStatus', old.verification_status,
        'intakeStatus', old.intake_status
      ),
      jsonb_build_object(
        'profileStatus', new.profile_status,
        'verificationStatus', new.verification_status,
        'intakeStatus', new.intake_status
      ),
      'success'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_lawyer_changes on public.lawyers;
create trigger trg_audit_lawyer_changes
after update on public.lawyers
for each row execute function public.audit_lawyer_changes();

create or replace function public.audit_channel_creation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.audit_logs (
    actor_type, actor_id, action, target_type, target_id,
    before_state, after_state, result
  ) values (
    'system', 'database-trigger', 'channel.created', 'channel', new.id::text,
    null,
    jsonb_build_object('name', new.name, 'kind', new.kind, 'status', new.status),
    'success'
  );
  return new;
end;
$$;

drop trigger if exists trg_audit_channel_creation on public.channels;
create trigger trg_audit_channel_creation
after insert on public.channels
for each row execute function public.audit_channel_creation();

create or replace function public.track_entry_event(
  p_openid text,
  p_entry_session_id uuid,
  p_event_name text,
  p_case_type text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_session public.entry_sessions%rowtype;
begin
  if p_event_name not in ('professional_page_view','channel_page_view','case_type_click') then
    return jsonb_build_object('ok', false, 'errorCode', 'INVALID_INPUT');
  end if;

  select s.* into v_session
  from public.entry_sessions s
  where s.id = p_entry_session_id and s.openid = p_openid;

  if not found or v_session.expires_at < now() then
    return jsonb_build_object('ok', false, 'errorCode', 'ENTRY_UNAVAILABLE');
  end if;

  insert into public.access_events (entry_session_id, event_name, case_type)
  values (p_entry_session_id, p_event_name, nullif(trim(coalesce(p_case_type, '')), ''))
  on conflict do nothing;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.track_entry_event(text, uuid, text, text) from public;
grant execute on function public.track_entry_event(text, uuid, text, text) to service_role;