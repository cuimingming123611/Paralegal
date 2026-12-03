create or replace function public.get_lawyer_profile(p_openid text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile jsonb;
begin
  select jsonb_build_object(
    'lawyerId', l.id,
    'displayName', l.display_name,
    'firmName', l.firm_name,
    'city', l.city,
    'practiceAreas', l.practice_areas,
    'bio', l.bio,
    'contactPhone', l.contact_phone,
    'accountStatus', u.account_status,
    'verificationStatus', l.verification_status,
    'profileStatus', l.profile_status,
    'intakeStatus', l.intake_status,
    'enabledCaseTypes', l.enabled_case_types,
    'publishedAt', case when l.profile_published_at is null then null
      else to_char(l.profile_published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end
  )
  into v_profile
  from public.users u
  left join public.lawyers l on l.user_id = u.id
  where u.openid = p_openid;

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'UNAUTHENTICATED');
  end if;

  if v_profile ->> 'lawyerId' is null then
    return jsonb_build_object('ok', true, 'profile', null);
  end if;

  return jsonb_build_object('ok', true, 'profile', v_profile);
end;
$$;

revoke all on function public.get_lawyer_profile(text) from public;
grant execute on function public.get_lawyer_profile(text) to service_role;