insert into storage.buckets (id, name, public, created_at, updated_at)
values ('channel-qrcodes', 'channel-qrcodes', true, now(), now())
on conflict (name) do update set public = true, updated_at = now();

create or replace function public.get_lawyer_channel_for_qr(
  p_openid text,
  p_channel_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_channel public.channels%rowtype;
begin
  select c.* into v_channel
  from public.channels c
  join public.lawyers l on l.id = c.lawyer_id
  join public.users u on u.id = l.user_id
  where c.id = p_channel_id
    and u.openid = p_openid
    and c.status = 'active';

  if not found then
    return jsonb_build_object('ok', false, 'errorCode', 'ENTRY_UNAVAILABLE');
  end if;

  return jsonb_build_object(
    'ok', true,
    'channelId', v_channel.id,
    'entryCode', v_channel.entry_code,
    'name', v_channel.name
  );
end;
$$;

revoke all on function public.get_lawyer_channel_for_qr(text, uuid) from public;
grant execute on function public.get_lawyer_channel_for_qr(text, uuid) to service_role;