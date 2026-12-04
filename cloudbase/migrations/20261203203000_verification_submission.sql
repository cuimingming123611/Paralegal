alter table public.lawyers
  add column if not exists lawyer_license_no text;

alter table public.lawyers
  add column if not exists verification_submitted_at timestamptz;

create or replace function public.submit_lawyer_verification(
  p_openid text,
  p_license_no text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_account_status text;
  v_lawyer public.lawyers%rowtype;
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

  if trim(coalesce(p_license_no, '')) = '' then
    return jsonb_build_object('ok', false, 'errorCode', 'INVALID_INPUT');
  end if;

  update public.lawyers
  set lawyer_license_no = trim(p_license_no),
      verification_status = 'pending',
      verification_reason = null,
      verification_submitted_at = now(),
      updated_at = now()
  where id = v_lawyer.id;

  return jsonb_build_object(
    'ok', true,
    'verificationStatus', 'pending',
    'submittedAt', to_char(now() at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  );
end;
$$;

revoke all on function public.submit_lawyer_verification(text, text) from public;
grant execute on function public.submit_lawyer_verification(text, text) to service_role;