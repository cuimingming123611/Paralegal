create or replace function public.list_admin_leads_filtered(p_status text default null,p_case_type text default null,p_lawyer_name text default null,p_limit integer default 100)
returns jsonb language sql security definer set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('leadId',x.id,'lawyerId',l.id,'lawyerName',l.display_name,'clientName',x.client_name,'contactPhone',x.contact_phone,'caseType',x.case_type,'status',x.status,'summary',x.summary,'createdAt',to_char(x.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by x.created_at desc),'[]'::jsonb)
  from public.leads x join public.lawyers l on l.id=x.lawyer_id
  where (p_status is null or p_status='' or x.status=p_status)
    and (p_case_type is null or p_case_type='' or x.case_type=p_case_type)
    and (p_lawyer_name is null or p_lawyer_name='' or l.display_name ilike '%'||p_lawyer_name||'%')
  limit greatest(1,least(coalesce(p_limit,100),500));
$$;
create or replace function public.get_admin_lead(p_lead_id uuid)
returns jsonb language sql security definer set search_path=public as $$
  select jsonb_build_object('leadId',x.id,'lawyerId',l.id,'lawyerName',l.display_name,'clientName',x.client_name,'contactPhone',x.contact_phone,'caseType',x.case_type,'status',x.status,'summary',x.summary,'createdAt',to_char(x.created_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) from public.leads x join public.lawyers l on l.id=x.lawyer_id where x.id=p_lead_id;
$$;
revoke all on function public.list_admin_leads_filtered(text,text,text,integer) from public;
revoke all on function public.get_admin_lead(uuid) from public;
grant execute on function public.list_admin_leads_filtered(text,text,text,integer) to service_role;
grant execute on function public.get_admin_lead(uuid) to service_role;