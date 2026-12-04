create table if not exists public.case_templates (
  id text primary key,
  name text not null,
  description text not null default '',
  fields jsonb not null default '[]'::jsonb,
  version integer not null default 1,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.case_templates (id, name, description, fields, version, active)
values
  ('marriage_family', '婚姻家事', '婚姻、子女、财产等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"关键经过","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true),
  ('labor_dispute', '劳动纠纷', '劳动关系、工资、解除等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"入职、争议和沟通过程","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true),
  ('contract_dispute', '合同纠纷', '合同履行、违约和损失等事实整理', '[{"id":"brief","label":"一句话说明你的问题","type":"textarea","required":true},{"id":"keyFacts","label":"合同签订与履行经过","type":"textarea","required":true},{"id":"desiredOutcome","label":"你希望解决什么","type":"textarea","required":true}]'::jsonb, 1, true)
on conflict (id) do update
set name = excluded.name, description = excluded.description, fields = excluded.fields, active = excluded.active;

create table if not exists public.intake_drafts (
  id uuid primary key default gen_random_uuid(),
  openid text not null,
  lawyer_id uuid not null references public.lawyers(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  entry_session_id uuid not null references public.entry_sessions(id) on delete cascade,
  case_type text not null,
  template_id text not null references public.case_templates(id),
  template_version integer not null,
  answers jsonb not null default '{}'::jsonb,
  status text not null default 'draft' check (status in ('draft','submitted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_intake_drafts_openid on public.intake_drafts(openid);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  intake_draft_id uuid not null unique references public.intake_drafts(id) on delete cascade,
  lawyer_id uuid not null references public.lawyers(id) on delete cascade,
  channel_id uuid not null references public.channels(id) on delete cascade,
  case_type text not null,
  client_name text not null,
  contact_phone text not null,
  summary jsonb not null default '{}'::jsonb,
  status text not null default 'new' check (status in ('new','following','closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_leads_lawyer_id on public.leads(lawyer_id, created_at desc);

alter table public.case_templates enable row level security;
alter table public.intake_drafts enable row level security;
alter table public.leads enable row level security;

revoke all on public.case_templates from anon;
revoke all on public.case_templates from authenticated;
revoke all on public.intake_drafts from anon;
revoke all on public.intake_drafts from authenticated;
revoke all on public.leads from anon;
revoke all on public.leads from authenticated;
grant all on public.case_templates to service_role;
grant all on public.intake_drafts to service_role;
grant all on public.leads to service_role;

create or replace function public.list_entry_case_templates(p_entry_code text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_types text[]; v_result jsonb;
begin
  select l.enabled_case_types into v_types from public.channels c join public.lawyers l on l.id=c.lawyer_id where c.entry_code=p_entry_code and c.status='active';
  if not found then return jsonb_build_object('ok',false,'errorCode','ENTRY_UNAVAILABLE'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('caseType',t.id,'name',t.name,'description',t.description,'templateId',t.id,'version',t.version,'fields',t.fields) order by t.name),'[]'::jsonb) into v_result from public.case_templates t where t.active and t.id=any(v_types);
  return jsonb_build_object('ok',true,'templates',v_result);
end;
$$;

create or replace function public.create_intake_draft(p_openid text, p_entry_code text, p_case_type text)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_channel public.channels%rowtype; v_lawyer public.lawyers%rowtype; v_user public.users%rowtype; v_template public.case_templates%rowtype; v_draft public.intake_drafts%rowtype; v_session_id uuid;
begin
  select c.* into v_channel from public.channels c where c.entry_code=p_entry_code and c.status='active';
  if not found then return jsonb_build_object('ok',false,'errorCode','ENTRY_UNAVAILABLE'); end if;
  select l.* into v_lawyer from public.lawyers l where l.id=v_channel.lawyer_id;
  select u.* into v_user from public.users u where u.id=v_lawyer.user_id;
  if not found or v_lawyer.profile_status<>'published' or v_user.account_status<>'active' or v_lawyer.intake_status<>'open' or not (p_case_type=any(v_lawyer.enabled_case_types)) then return jsonb_build_object('ok',false,'errorCode','INTAKE_UNAVAILABLE'); end if;
  select t.* into v_template from public.case_templates t where t.id=p_case_type and t.active;
  if not found then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  insert into public.entry_sessions (openid,lawyer_id,channel_id,expires_at) values (p_openid,v_lawyer.id,v_channel.id,now()+interval '30 minutes') returning id into v_session_id;
  insert into public.intake_drafts (openid,lawyer_id,channel_id,entry_session_id,case_type,template_id,template_version) values (p_openid,v_lawyer.id,v_channel.id,v_session_id,p_case_type,v_template.id,v_template.version) returning * into v_draft;
  return jsonb_build_object('ok',true,'draft',jsonb_build_object('draftId',v_draft.id,'caseType',v_draft.case_type,'templateId',v_template.id,'fields',v_template.fields));
end;
$$;

create or replace function public.save_intake_draft(p_openid text,p_draft_id uuid,p_answers jsonb,p_ai_summary jsonb default null)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_draft public.intake_drafts%rowtype;
begin
  select * into v_draft from public.intake_drafts where id=p_draft_id and openid=p_openid for update;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  if v_draft.status<>'draft' then return jsonb_build_object('ok',false,'errorCode','CONFLICT'); end if;
  update public.intake_drafts set answers=coalesce(p_answers,'{}'::jsonb),updated_at=now() where id=p_draft_id;
  return jsonb_build_object('ok',true,'draftId',p_draft_id);
end;
$$;

create or replace function public.submit_intake_draft(p_openid text,p_draft_id uuid,p_client_name text,p_contact_phone text)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_draft public.intake_drafts%rowtype; v_lead public.leads%rowtype;
begin
  select * into v_draft from public.intake_drafts where id=p_draft_id and openid=p_openid for update;
  if not found then return jsonb_build_object('ok',false,'errorCode','FORBIDDEN'); end if;
  if trim(coalesce(p_client_name,''))='' or trim(coalesce(p_contact_phone,''))='' then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  insert into public.leads (intake_draft_id,lawyer_id,channel_id,case_type,client_name,contact_phone,summary) values (v_draft.id,v_draft.lawyer_id,v_draft.channel_id,v_draft.case_type,trim(p_client_name),trim(p_contact_phone),v_draft.answers) on conflict (intake_draft_id) do update set updated_at=now() returning * into v_lead;
  update public.intake_drafts set status='submitted',updated_at=now() where id=v_draft.id;
  return jsonb_build_object('ok',true,'lead',jsonb_build_object('leadId',v_lead.id,'status',v_lead.status,'caseType',v_lead.case_type));
end;
$$;

create or replace function public.list_lawyer_leads(p_openid text)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_lawyer_id uuid; v_result jsonb;
begin
  select l.id into v_lawyer_id from public.users u join public.lawyers l on l.user_id=u.id where u.openid=p_openid;
  if not found then return jsonb_build_object('ok',false,'errorCode','PROFILE_NOT_FOUND'); end if;
  select coalesce(jsonb_agg(jsonb_build_object('leadId',x.id,'clientName',x.client_name,'contactPhone',x.contact_phone,'caseType',x.case_type,'status',x.status,'summary',x.summary,'createdAt',to_char(x.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by x.created_at desc),'[]'::jsonb) into v_result from public.leads x where x.lawyer_id=v_lawyer_id;
  return jsonb_build_object('ok',true,'leads',v_result);
end;
$$;

revoke all on function public.list_entry_case_templates(text) from public;
revoke all on function public.create_intake_draft(text,text,text) from public;
revoke all on function public.save_intake_draft(text,uuid,jsonb,jsonb) from public;
revoke all on function public.submit_intake_draft(text,uuid,text,text) from public;
revoke all on function public.list_lawyer_leads(text) from public;
grant execute on function public.list_entry_case_templates(text) to service_role;
grant execute on function public.create_intake_draft(text,text,text) to service_role;
grant execute on function public.save_intake_draft(text,uuid,jsonb,jsonb) to service_role;
grant execute on function public.submit_intake_draft(text,uuid,text,text) to service_role;
grant execute on function public.list_lawyer_leads(text) to service_role;