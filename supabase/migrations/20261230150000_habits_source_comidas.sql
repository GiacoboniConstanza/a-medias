-- Hábito opcional «Cargué mis comidas»: se tilda solo al leer comidas del día.
-- source null = hábito manual; 'comidas' = automático (sin habit_checks).

alter table public.habits
  add column source text null;

alter table public.habits
  add constraint habits_source_check
  check (source is null or source in ('comidas'));

-- Un solo hábito comidas activo por dueña.
create unique index habits_one_comidas_per_owner_idx
  on public.habits (owner_id)
  where source = 'comidas' and not archived;

create or replace function private.guard_habit_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  habit_owner uuid;
  habit_source text;
  actor uuid := (select auth.uid());
  target uuid := case when tg_op = 'DELETE' then old.habit_id else new.habit_id end;
begin
  select h.owner_id, h.source
  into habit_owner, habit_source
  from public.habits as h
  where h.id = target;

  if habit_owner is null then
    raise exception 'Ese hábito no existe';
  end if;

  if actor is not null and habit_owner is distinct from actor then
    raise exception 'Ese hábito no es tuyo';
  end if;

  if tg_op = 'INSERT' and habit_source is not null then
    raise exception 'Este hábito se tilda solo';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.guard_habit_check() from public, anon, authenticated;
