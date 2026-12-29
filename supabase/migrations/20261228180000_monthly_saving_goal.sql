-- Meta mensual de ahorro: 100% personal y privada (solo el dueño lee/escribe).

create table public.monthly_saving_goals (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null default false,
  mode text not null default 'percent'
    check (mode in ('percent', 'fixed')),
  value numeric(12, 2) not null default 0
    check (value >= 0 and (mode <> 'percent' or value <= 100)),
  updated_at timestamptz not null default now()
);

alter table public.monthly_saving_goals enable row level security;

create policy monthly_saving_goals_select on public.monthly_saving_goals
for select to authenticated
using (user_id = (select auth.uid()));

create policy monthly_saving_goals_insert on public.monthly_saving_goals
for insert to authenticated
with check (user_id = (select auth.uid()));

create policy monthly_saving_goals_update on public.monthly_saving_goals
for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

create policy monthly_saving_goals_delete on public.monthly_saving_goals
for delete to authenticated
using (user_id = (select auth.uid()));

revoke all on table public.monthly_saving_goals from public, anon;
grant select, insert, update, delete on table public.monthly_saving_goals to authenticated;
