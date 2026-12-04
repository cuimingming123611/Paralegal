create table if not exists public.ai_settings (
  id integer primary key default 1 check (id=1),
  enabled boolean not null default false,
  base_url text not null default '',
  model text not null default '',
  api_key text not null default '',
  timeout_ms integer not null default 15000,
  updated_at timestamptz not null default now()
);
insert into public.ai_settings (id) values (1) on conflict (id) do nothing;

alter table public.intake_drafts add column if not exists ai_summary jsonb;
alter table public.intake_drafts add column if not exists ai_status text not null default 'not_requested';

alter table public.ai_settings enable row level security;
revoke all on public.ai_settings from anon;
revoke all on public.ai_settings from authenticated;
grant all on public.ai_settings to service_role;

create or replace function public.get_ai_runtime_settings()
returns jsonb language sql security definer set search_path=public as $$
  select jsonb_build_object('enabled',enabled,'baseUrl',base_url,'model',model,'apiKey',api_key,'timeoutMs',timeout_ms) from public.ai_settings where id=1;
$$;

create or replace function public.get_intake_draft_record(p_openid text,p_draft_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.intake_drafts%rowtype;
begin
  select * into v from public.intake_drafts where id=p_draft_id and openid=p_openid;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  return jsonb_build_object('ok',true,'draft',jsonb_build_object('draftId',v.id,'caseType',v.case_type,'answers',v.answers,'aiSummary',v.ai_summary,'aiStatus',v.ai_status));
end;
$$;

create or replace function public.save_intake_ai_summary(p_openid text,p_draft_id uuid,p_summary jsonb,p_status text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  update public.intake_drafts set ai_summary=p_summary,ai_status=p_status,updated_at=now() where id=p_draft_id and openid=p_openid;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  return jsonb_build_object('ok',true,'summary',p_summary,'aiStatus',p_status);
end;
$$;

create or replace function public.update_lead_status(p_openid text,p_lead_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_lead public.leads%rowtype;
begin
  if p_status not in ('new','following','closed') then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  update public.leads x set status=p_status,updated_at=now()
  from public.users u join public.lawyers l on l.user_id=u.id
  where x.id=p_lead_id and x.lawyer_id=l.id and u.openid=p_openid
  returning x.* into v_lead;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  return jsonb_build_object('ok',true,'leadId',v_lead.id,'status',v_lead.status);
end;
$$;

create or replace function public.submit_intake_draft(p_openid text,p_draft_id uuid,p_client_name text,p_contact_phone text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v_draft public.intake_drafts%rowtype; v_lead public.leads%rowtype;
begin
  select * into v_draft from public.intake_drafts where id=p_draft_id and openid=p_openid for update;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  if trim(coalesce(p_client_name,''))='' or trim(coalesce(p_contact_phone,''))='' then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  insert into public.leads (intake_draft_id,lawyer_id,channel_id,case_type,client_name,contact_phone,summary)
  values (v_draft.id,v_draft.lawyer_id,v_draft.channel_id,v_draft.case_type,trim(p_client_name),trim(p_contact_phone),v_draft.answers||jsonb_build_object('aiSummary',coalesce(v_draft.ai_summary,'{}'::jsonb)))
  on conflict (intake_draft_id) do update set updated_at=now() returning * into v_lead;
  update public.intake_drafts set status='submitted',updated_at=now() where id=v_draft.id;
  return jsonb_build_object('ok',true,'lead',jsonb_build_object('leadId',v_lead.id,'status',v_lead.status,'caseType',v_lead.case_type));
end;
$$;

revoke all on function public.get_ai_runtime_settings() from public;
revoke all on function public.get_intake_draft_record(text,uuid) from public;
revoke all on function public.save_intake_ai_summary(text,uuid,jsonb,text) from public;
revoke all on function public.update_lead_status(text,uuid,text) from public;
revoke all on function public.submit_intake_draft(text,uuid,text,text) from public;
grant execute on function public.get_ai_runtime_settings() to service_role;
grant execute on function public.get_intake_draft_record(text,uuid) to service_role;
grant execute on function public.save_intake_ai_summary(text,uuid,jsonb,text) to service_role;
grant execute on function public.update_lead_status(text,uuid,text) to service_role;
grant execute on function public.submit_intake_draft(text,uuid,text,text) to service_role;