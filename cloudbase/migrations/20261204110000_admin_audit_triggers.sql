create or replace function public.audit_user_account_changes()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.account_status is distinct from new.account_status then
    insert into public.audit_logs(actor_type,actor_id,action,target_type,target_id,before_state,after_state,result)
    values('system','database-trigger','user.account_status_changed','user',new.id::text,jsonb_build_object('accountStatus',old.account_status),jsonb_build_object('accountStatus',new.account_status),'success');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_audit_user_account_changes on public.users;
create trigger trg_audit_user_account_changes after update on public.users for each row execute function public.audit_user_account_changes();

create or replace function public.audit_lead_status_changes()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.status is distinct from new.status then
    insert into public.audit_logs(actor_type,actor_id,action,target_type,target_id,before_state,after_state,result)
    values('system','database-trigger','lead.status_changed','lead',new.id::text,jsonb_build_object('status',old.status),jsonb_build_object('status',new.status),'success');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_audit_lead_status_changes on public.leads;
create trigger trg_audit_lead_status_changes after update on public.leads for each row execute function public.audit_lead_status_changes();

create or replace function public.audit_ai_settings_changes()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if old.enabled is distinct from new.enabled or old.model is distinct from new.model or old.base_url is distinct from new.base_url then
    insert into public.audit_logs(actor_type,actor_id,action,target_type,target_id,before_state,after_state,result)
    values('system','database-trigger','ai.settings_changed','ai_settings','1',jsonb_build_object('enabled',old.enabled,'model',old.model,'baseUrl',old.base_url),jsonb_build_object('enabled',new.enabled,'model',new.model,'baseUrl',new.base_url),'success');
  end if;
  return new;
end;
$$;
drop trigger if exists trg_audit_ai_settings_changes on public.ai_settings;
create trigger trg_audit_ai_settings_changes after update on public.ai_settings for each row execute function public.audit_ai_settings_changes();