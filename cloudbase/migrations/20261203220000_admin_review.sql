create or replace function public.list_lawyer_verifications(p_status text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_items jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'lawyerId', l.id,
    'displayName', l.display_name,
    'firmName', l.firm_name,
    'city', l.city,
    'lawyerLicenseNo', l.lawyer_license_no,
    'verificationStatus', l.verification_status,
    'verificationReason', l.verification_reason,
    'profileStatus', l.profile_status,
    'submittedAt', case when l.verification_submitted_at is null then null
      else to_char(l.verification_submitted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  ) order by l.verification_submitted_at desc nulls last), '[]'::jsonb)
  into v_items
  from public.lawyers l
  where l.verification_status = coalesce(nullif(p_status, ''), 'pending');

  return jsonb_build_object('ok', true, 'items', v_items);
end;
$$;

create or replace function public.review_lawyer_verification(
  p_lawyer_id uuid,
  p_decision text,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_lawyer public.lawyers%rowtype;
  v_status text;
begin
  if p_decision not in ('approve', 'reject') then
    return jsonb_build_object('ok', false, 'errorCode', 'INVALID_INPUT');
  end if;

  select l.* into v_lawyer from public.lawyers l where l.id = p_lawyer_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'PROFILE_NOT_FOUND');
  end if;

  v_status := case when p_decision = 'approve' then 'verified' else 'rejected' end;

  update public.lawyers
  set verification_status = v_status,
      verification_reason = nullif(trim(coalesce(p_reason, '')), ''),
      updated_at = now()
  where id = p_lawyer_id;

  return jsonb_build_object(
    'ok', true,
    'lawyerId', p_lawyer_id,
    'verificationStatus', v_status,
    'profileStatus', v_lawyer.profile_status,
    'verifiedBadge', v_status = 'verified'
  );
end;
$$;

revoke all on function public.list_lawyer_verifications(text) from public;
revoke all on function public.review_lawyer_verification(uuid, text, text) from public;
grant execute on function public.list_lawyer_verifications(text) to service_role;
grant execute on function public.review_lawyer_verification(uuid, text, text) to service_role;