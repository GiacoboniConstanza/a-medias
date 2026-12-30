-- Recordatorios suaves de Comidas (#17).
-- Agrega meal_type a scheduled_reminders (nullable) para identificar el momento
-- sin depender del título. Justificación: ref_table/ref_id exige uuid y no encaja
-- con un enum de momentos; una columna nullable es el cambio más chico y no
-- afecta a Medicamentos ni Finanzas (que no usan scheduled_reminders para sus avisos).
-- Idempotente y solo agrega: columna, checks, índice parcial, reemplazo de
-- reminder_is_due y claim_due_reminders con filtros solo para module='comidas'.

alter table public.scheduled_reminders
  add column if not exists meal_type text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'scheduled_reminders_meal_type_values'
      and conrelid = 'public.scheduled_reminders'::regclass
  ) then
    alter table public.scheduled_reminders
      add constraint scheduled_reminders_meal_type_values
      check (
        meal_type is null
        or meal_type in ('desayuno', 'almuerzo', 'merienda', 'cena', 'snack')
      );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'scheduled_reminders_meal_type_comidas'
      and conrelid = 'public.scheduled_reminders'::regclass
  ) then
    alter table public.scheduled_reminders
      add constraint scheduled_reminders_meal_type_comidas
      check (
        (module = 'comidas' and meal_type is not null)
        or (module <> 'comidas' and meal_type is null)
      );
  end if;
end
$$;

create unique index if not exists scheduled_reminders_comidas_meal_uidx
  on public.scheduled_reminders (user_id, meal_type)
  where module = 'comidas' and meal_type is not null;

-- Recurrente: Comidas usa ventana de 5 minutos y como máximo un envío por día
-- local (timezone de la fila). El resto de módulos conserva el minuto exacto.
create or replace function private.reminder_is_due(
  r public.scheduled_reminders,
  p_at timestamptz
)
returns boolean
language sql
stable
set search_path = public
as $$
  select
    r.active
    and case
      when r.fire_at is not null then
        r.last_sent_at is null
        and p_at >= r.fire_at
      when r.module = 'comidas' then
        (
          r.last_sent_at is null
          or (r.last_sent_at at time zone r.timezone)::date
             < (p_at at time zone r.timezone)::date
        )
        and (
          select
            local_ts::time >= r.local_time
            and local_ts::time < (r.local_time + interval '5 minutes')
            and (r.days_of_week is null or (extract(isodow from local_ts)::integer - 1) = any (r.days_of_week))
            and (r.starts_on is null or local_ts::date >= r.starts_on)
            and (r.ends_on is null or local_ts::date <= r.ends_on)
          from (select (p_at at time zone r.timezone) as local_ts) as t
        )
      else
        (
          r.last_sent_at is null
          or r.last_sent_at < date_trunc('minute', p_at)
        )
        and (
          select
            local_ts::time >= r.local_time
            and local_ts::time < (r.local_time + interval '1 minute')
            and (r.days_of_week is null or (extract(isodow from local_ts)::integer - 1) = any (r.days_of_week))
            and (r.starts_on is null or local_ts::date >= r.starts_on)
            and (r.ends_on is null or local_ts::date <= r.ends_on)
          from (select (p_at at time zone r.timezone) as local_ts) as t
        )
    end;
$$;

revoke all on function private.reminder_is_due(public.scheduled_reminders, timestamptz)
  from public, anon, authenticated;

-- Filtra Comidas por user_modules.enabled al reclamar; no desactiva filas.
create or replace function public.claim_due_reminders(p_at timestamptz default now())
returns setof public.scheduled_reminders
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  with due as (
    select s.id
    from public.scheduled_reminders as s
    where private.reminder_is_due(s, p_at)
      and (
        s.module <> 'comidas'
        or exists (
          select 1
          from public.user_modules as um
          where um.user_id = s.user_id
            and um.module = 'comidas'
            and um.enabled = true
        )
      )
    for update of s skip locked
  ),
  updated as (
    update public.scheduled_reminders as s
    set
      last_sent_at = p_at,
      active = case when s.fire_at is not null then false else s.active end,
      updated_at = statement_timestamp()
    from due
    where s.id = due.id
    returning s.*
  )
  select * from updated;
end;
$$;

revoke all on function public.claim_due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(timestamptz) to service_role;
