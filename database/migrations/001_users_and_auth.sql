create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  openid text not null unique,
  unionid text,
  role text not null default 'client' check (role in ('client', 'lawyer', 'admin')),
  lawyer_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_role on public.users(role);
create index if not exists idx_users_lawyer_id on public.users(lawyer_id) where lawyer_id is not null;

alter table public.users enable row level security;

revoke all on public.users from anon;
revoke all on public.users from authenticated;
grant select on public.users to authenticated;
grant all on public.users to service_role;

drop policy if exists users_select_self on public.users;
create policy users_select_self on public.users
for select to authenticated
using (
  openid = (
    current_setting('request.jwt.claims', true)::jsonb ->> 'sub'
  )
);

comment on table public.users is '小程序用户与平台角色；关键写操作只能通过受信云函数完成。';