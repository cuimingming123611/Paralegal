create table if not exists public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  status text not null,
  model text,
  latency_ms integer,
  total_tokens integer,
  created_at timestamptz not null default now()
);
alter table public.ai_runs enable row level security;
revoke all on public.ai_runs from anon;
revoke all on public.ai_runs from authenticated;
grant all on public.ai_runs to service_role;

create or replace function public.log_ai_run(p_action text,p_status text,p_model text,p_latency_ms integer,p_total_tokens integer)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  insert into public.ai_runs(action,status,model,latency_ms,total_tokens) values (p_action,p_status,p_model,p_latency_ms,p_total_tokens);
  return jsonb_build_object('ok',true);
end;
$$;

create or replace function public.list_ai_runs(p_limit integer default 50)
returns jsonb language sql security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'action',action,'status',status,'model',model,'latencyMs',latency_ms,'totalTokens',total_tokens,'createdAt',to_char(created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by created_at desc),'[]'::jsonb)
  from (select * from public.ai_runs order by created_at desc limit greatest(1,least(coalesce(p_limit,50),200))) x;
$$;

create or replace function public.update_admin_lead_status(p_lead_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare v public.leads%rowtype;
begin
  if p_status not in ('new','following','closed') then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  update public.leads set status=p_status,updated_at=now() where id=p_lead_id returning * into v;
  if not found then return jsonb_build_object('ok',false,'errorCode','INVALID_INPUT'); end if;
  return jsonb_build_object('ok',true,'leadId',v.id,'status',v.status);
end;
$$;

revoke all on function public.log_ai_run(text,text,text,integer,integer) from public;
revoke all on function public.list_ai_runs(integer) from public;
revoke all on function public.update_admin_lead_status(uuid,text) from public;
grant execute on function public.log_ai_run(text,text,text,integer,integer) to service_role;
grant execute on function public.list_ai_runs(integer) to service_role;
grant execute on function public.update_admin_lead_status(uuid,text) to service_role;