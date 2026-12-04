alter table public.ai_settings add column if not exists follow_up_prompt text not null default '你是案情信息整理助手，只围绕允许的信息项追问事实，不提供法律意见。请返回 JSON：{"question":"","targetField":""}。';
alter table public.ai_settings add column if not exists summary_prompt text not null default '你是案情信息整理助手，只整理事实，不提供法律意见。请只返回 JSON：{"facts":"","timeline":"","disputedPoints":"","missingInformation":[]}。';

create or replace function public.get_ai_runtime_settings()
returns jsonb language sql security definer set search_path=public as $$
  select jsonb_build_object('enabled',enabled,'baseUrl',base_url,'model',model,'apiKey',api_key,'timeoutMs',timeout_ms,'followUpPrompt',follow_up_prompt,'summaryPrompt',summary_prompt) from public.ai_settings where id=1;
$$;

create or replace function public.get_ai_settings_masked()
returns jsonb language sql security definer set search_path=public as $$
  select jsonb_build_object('enabled',enabled,'baseUrl',base_url,'model',model,'apiKeyMasked',case when api_key='' then '' else left(api_key,6)||'******'||right(api_key,4) end,'hasApiKey',api_key<>'','timeoutMs',timeout_ms,'followUpPrompt',follow_up_prompt,'summaryPrompt',summary_prompt,'updatedAt',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) from public.ai_settings where id=1;
$$;

create or replace function public.save_ai_settings_admin(p_enabled boolean,p_base_url text,p_model text,p_api_key text,p_timeout_ms integer,p_follow_up_prompt text,p_summary_prompt text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  update public.ai_settings set enabled=coalesce(p_enabled,false),base_url=trim(coalesce(p_base_url,'')),model=trim(coalesce(p_model,'')),api_key=case when p_api_key is null or trim(p_api_key)='' or position('*' in p_api_key)>0 then api_key else trim(p_api_key) end,timeout_ms=greatest(1000,least(coalesce(p_timeout_ms,15000),60000)),follow_up_prompt=coalesce(nullif(trim(p_follow_up_prompt),''),follow_up_prompt),summary_prompt=coalesce(nullif(trim(p_summary_prompt),''),summary_prompt),updated_at=now() where id=1;
  return public.get_ai_settings_masked();
end;
$$;

create or replace function public.list_admin_leads()
returns jsonb language sql security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('leadId',x.id,'lawyerName',l.display_name,'clientName',x.client_name,'contactPhone',x.contact_phone,'caseType',x.case_type,'status',x.status,'summary',x.summary,'createdAt',to_char(x.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by x.created_at desc),'[]'::jsonb) from public.leads x join public.lawyers l on l.id=x.lawyer_id;
$$;

revoke all on function public.get_ai_settings_masked() from public;
revoke all on function public.save_ai_settings_admin(boolean,text,text,text,integer,text,text) from public;
revoke all on function public.list_admin_leads() from public;
grant execute on function public.get_ai_settings_masked() to service_role;
grant execute on function public.save_ai_settings_admin(boolean,text,text,text,integer,text,text) to service_role;
grant execute on function public.list_admin_leads() to service_role;