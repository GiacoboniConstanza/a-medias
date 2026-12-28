-- Alinea private.plan_partner_status_at con «Te quedan» del Resumen:
-- el disponible de la compañera incorpora el efecto de caja de las
-- transferencias del mes (period = target_month): +amount si to_id =
-- partner, -amount si from_id = partner. Solo se expone el estado
-- (alcanza / no_alcanza / falta_sueldo), sin montos privados.

create or replace function private.plan_partner_status_at(target_month date)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  hid uuid;
  partner uuid;
  salary numeric;
  shared_total numeric := 0;
  private_total numeric := 0;
  commitment numeric := 0;
  transfer_net numeric := 0;
  ids uuid[];
  percents integer[];
  row_amount numeric;
  month_start date := date_trunc('month', target_month)::date;
begin
  if uid is null then
    return null;
  end if;

  hid := private.my_household_id();
  if hid is null then
    return null;
  end if;

  select p.id into partner
  from public.profiles as p
  where p.household_id = hid
    and p.id <> uid
  order by p.id
  limit 1;

  if partner is null then
    return null;
  end if;

  -- Misma regla que private.salary_at / bases_at: suma del mes desde el corte.
  select coalesce(b.amount, 0)
  into salary
  from private.bases_at(hid, target_month, null, null, null, false) as b
  where b.user_id = partner;

  if coalesce(salary, 0) <= 0 then
    return 'falta_sueldo';
  end if;

  select
    coalesce(array_agg(s.user_id order by s.user_id), array[]::uuid[]),
    coalesce(array_agg(s.percent order by s.user_id), array[]::integer[])
  into ids, percents
  from private.percents_for(hid, target_month, null, null, null, false) as s;

  for row_amount in
    select
      case
        when pay.amount is not null then pay.amount
        else private.fixed_amount_for_month(f.id, target_month)
      end
    from public.fixed_expenses as f
    left join public.fixed_payments as pay
      on pay.fixed_expense_id = f.id and pay.month = target_month
    where f.household_id = hid
      and f.is_shared
      and f.paused_at is null
  loop
    if row_amount is not null then
      shared_total := shared_total + row_amount;
    end if;
  end loop;

  for row_amount in
    select
      case
        when pay.amount is not null then pay.amount
        else private.fixed_amount_for_month(f.id, target_month)
      end
    from public.fixed_expenses as f
    left join public.fixed_payments as pay
      on pay.fixed_expense_id = f.id and pay.month = target_month
    where f.household_id = hid
      and not f.is_shared
      and f.owner_id = partner
      and f.paused_at is null
  loop
    if row_amount is not null then
      private_total := private_total + row_amount;
    end if;
  end loop;

  for row_amount in
    select i.amount
    from public.plan_items as i
    where i.household_id = hid
      and not i.is_private
      and i.chosen
      and i.expense_id is null
  loop
    commitment := commitment + private.share_cents_for(row_amount, partner, ids, percents);
  end loop;

  for row_amount in
    select e.amount
    from public.plan_items as i
    join public.expenses as e on e.id = i.expense_id
    where i.household_id = hid
      and not i.is_private
      and e.is_shared
      and e.period = target_month
  loop
    commitment := commitment + private.share_cents_for(row_amount, partner, ids, percents);
  end loop;

  -- Misma lógica que loanMonthEffect / remainingAfterLoans: net = -given + received.
  select coalesce(
    sum(
      case
        when t.to_id = partner then t.amount
        when t.from_id = partner then -t.amount
        else 0
      end
    ),
    0
  )
  into transfer_net
  from public.transfers as t
  where t.period = month_start
    and (t.from_id = partner or t.to_id = partner);

  if salary
    - private.share_cents_for(shared_total, partner, ids, percents)
    - private_total
    - commitment
    + transfer_net >= 0 then
    return 'alcanza';
  end if;
  return 'no_alcanza';
end;
$$;

revoke all on function private.plan_partner_status_at(date) from public, anon, authenticated;
