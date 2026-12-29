-- Avisos push: gasto compartido (kind shared) y resumen del domingo (kind sunday).
-- No modifica claim_finance_due_pushes ni los kinds de diario/dues/silence/budget.

alter table public.finance_push_sends
  drop constraint if exists finance_push_sends_kind;

alter table public.finance_push_sends
  add constraint finance_push_sends_kind
  check (
    kind in (
      'daily',
      'dues',
      'silence',
      'budget_80',
      'budget_100',
      'shared',
      'sunday'
    )
  );

-- Deuda del mes con transferencias (misma fórmula que settle_shared_month).
-- >0 → la compañera le debe al actor; <0 → el actor le debe a la compañera; 0 → a mano.
create or replace function private.finance_debt_signed(
  p_household uuid,
  p_actor uuid,
  p_partner uuid,
  p_month date
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  month_start date := date_trunc('month', p_month)::date;
  transfers_part numeric := 0;
  shared_total numeric := 0;
  partner_share numeric := 0;
  partner_paid numeric := 0;
  member_ids uuid[] := array[]::uuid[];
  member_percents integer[] := array[]::integer[];
  rec record;
begin
  if p_household is null or p_actor is null or p_partner is null then
    return 0;
  end if;

  select coalesce(
    sum(
      case
        when t.from_id = p_actor and t.to_id = p_partner then t.amount
        when t.from_id = p_partner and t.to_id = p_actor then -t.amount
        else 0
      end
    ),
    0
  )
  into transfers_part
  from public.transfers as t
  where t.closed_at is null
    and t.settlement_id is null
    and t.period <= month_start
    and (
      (t.from_id = p_actor and t.to_id = p_partner)
      or (t.from_id = p_partner and t.to_id = p_actor)
    );

  transfers_part := round(transfers_part, 2);

  select coalesce(sum(e.amount), 0)
  into shared_total
  from public.expenses as e
  where e.household_id = p_household
    and e.is_shared
    and e.period = month_start;

  shared_total := round(shared_total, 2);

  for rec in
    select sp.user_id, sp.percent
    from private.household_split_percents(p_household, month_start) as sp
    order by sp.user_id
  loop
    member_ids := member_ids || rec.user_id;
    member_percents := member_percents || rec.percent;
  end loop;

  partner_share := round(
    private.share_cents_for(shared_total, p_partner, member_ids, member_percents),
    2
  );

  select coalesce(sum(e.amount), 0)
  into partner_paid
  from public.expenses as e
  where e.household_id = p_household
    and e.is_shared
    and e.period = month_start
    and e.payer_id = p_partner;

  partner_paid := round(partner_paid, 2);

  return round(transfers_part + (partner_share - partner_paid), 2);
end;
$$;

revoke all on function private.finance_debt_signed(uuid, uuid, uuid, date)
  from public, anon, authenticated;

-- Claim idempotente: shared + sunday. Registra en finance_push_sends en la misma TX.
create or replace function public.claim_finance_shared_pushes(
  p_at timestamptz default now()
)
returns table (
  user_id uuid,
  kind text,
  send_key text,
  title text,
  body text,
  url text,
  tag text
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
declare
  local_ts timestamp;
  local_day date;
  local_time time;
  quiet boolean;
  cutoff timestamptz;
  sunday_slot timestamptz;
  lookback interval := interval '5 minutes';
begin
  local_ts := p_at at time zone 'America/Argentina/Buenos_Aires';
  local_day := local_ts::date;
  local_time := local_ts::time;
  quiet := local_time >= time '22:00' or local_time < time '09:00';
  -- Sin ráfaga al deploy: solo gastos de las últimas 24 h (y no ya claimados).
  cutoff := p_at - interval '24 hours';

  sunday_slot :=
    case
      when extract(dow from local_ts) = 0 then
        (local_day + time '20:00') at time zone 'America/Argentina/Buenos_Aires'
      else null
    end;

  return query
  with
  eligible as (
    select
      rp.user_id,
      rp.notify_shared,
      rp.sunday_summary,
      p.household_id,
      p.display_name
    from public.reminder_preferences as rp
    join public.profiles as p on p.id = rp.user_id
    where p.household_id is not null
      and exists (
        select 1
        from public.module_notification_prefs as pref
        where pref.user_id = rp.user_id
          and pref.module = 'finanzas'
          and pref.enabled
      )
  ),
  partners as (
    select
      e.user_id as recipient_id,
      e.household_id,
      e.notify_shared,
      e.sunday_summary,
      e.display_name as recipient_name,
      partner.id as loader_id,
      partner.display_name as loader_name
    from eligible as e
    join public.profiles as partner
      on partner.household_id = e.household_id
     and partner.id <> e.user_id
  ),
  -- Watermark: último gasto ya avisado por (destinatario, cargador).
  shared_watermarks as (
    select
      send.user_id as recipient_id,
      exp.owner_id as loader_id,
      max(exp.created_at) as last_created_at
    from public.finance_push_sends as send
    join public.expenses as exp on exp.id::text = send.send_key
    where send.kind = 'shared'
    group by send.user_id, exp.owner_id
  ),
  pending_shared as (
    select
      pr.recipient_id,
      pr.loader_id,
      pr.loader_name,
      exp.id as expense_id,
      exp.title as expense_title,
      exp.amount,
      exp.created_at
    from partners as pr
    join public.expenses as exp
      on exp.household_id = pr.household_id
     and exp.owner_id = pr.loader_id
     and exp.is_shared
     and not coalesce(exp.paid_from_bag, false)
     and exp.created_at >= cutoff
     and exp.created_at <= p_at
    left join shared_watermarks as wm
      on wm.recipient_id = pr.recipient_id
     and wm.loader_id = pr.loader_id
    where pr.notify_shared
      and not quiet
      and (wm.last_created_at is null or exp.created_at > wm.last_created_at)
  ),
  shared_groups as (
    select
      ps.recipient_id,
      ps.loader_id,
      ps.loader_name,
      count(*)::integer as expense_count,
      sum(ps.amount) as total_amount,
      max(ps.created_at) as last_created_at,
      (array_agg(ps.expense_id order by ps.created_at desc, ps.expense_id desc))[1] as last_expense_id,
      (array_agg(ps.expense_title order by ps.created_at desc, ps.expense_id desc))[1] as last_title
    from pending_shared as ps
    group by ps.recipient_id, ps.loader_id, ps.loader_name
    having max(ps.created_at) <= p_at - interval '10 minutes'
  ),
  shared_candidates as (
    select
      g.recipient_id as user_id,
      'shared'::text as kind,
      g.last_expense_id::text as send_key,
      case
        when g.expense_count = 1 then g.loader_name || ' cargó un gasto compartido'
        else g.loader_name || ' cargó ' || g.expense_count::text || ' gastos compartidos'
      end as title,
      case
        when g.expense_count = 1 then
          g.last_title || ' · ' || private.format_money_ar(g.total_amount)
        else
          'Total ' || private.format_money_ar(g.total_amount)
      end as body,
      '/movimientos'::text as url,
      ('finance-shared-' || g.recipient_id::text || '-' || g.last_expense_id::text) as tag
    from shared_groups as g
  ),
  sunday_eligible as (
    select
      pr.recipient_id,
      pr.loader_id,
      pr.loader_name,
      pr.household_id
    from partners as pr
    where pr.sunday_summary
      and sunday_slot is not null
      and sunday_slot <= p_at
      and sunday_slot >= p_at - lookback
      and not exists (
        select 1
        from public.finance_push_sends as send
        where send.user_id = pr.recipient_id
          and send.kind = 'sunday'
          and send.send_key = to_char(local_day, 'YYYY-MM-DD')
      )
  ),
  sunday_week as (
    select
      se.recipient_id,
      se.loader_id,
      se.loader_name,
      se.household_id,
      (date_trunc('week', local_day::timestamp))::date as week_start,
      local_day as week_end,
      date_trunc('month', local_day)::date as month_start
    from sunday_eligible as se
  ),
  sunday_split as (
    select
      sw.recipient_id,
      sw.loader_id,
      sw.loader_name,
      sw.household_id,
      sw.week_start,
      sw.week_end,
      sw.month_start,
      coalesce(
        (
          select array_agg(sp.user_id order by sp.user_id)
          from private.household_split_percents(sw.household_id, sw.month_start) as sp
        ),
        array[]::uuid[]
      ) as member_ids,
      coalesce(
        (
          select array_agg(sp.percent order by sp.user_id)
          from private.household_split_percents(sw.household_id, sw.month_start) as sp
        ),
        array[]::integer[]
      ) as member_percents
    from sunday_week as sw
  ),
  sunday_spent as (
    select
      ss.recipient_id,
      ss.loader_id,
      ss.loader_name,
      ss.household_id,
      ss.week_start,
      ss.week_end,
      ss.month_start,
      ss.member_ids,
      ss.member_percents,
      coalesce(
        (
          select sum(
            case
              when e.is_shared then
                private.share_cents_for(
                  e.amount,
                  ss.recipient_id,
                  ss.member_ids,
                  ss.member_percents
                )
              when e.owner_id = ss.recipient_id then e.amount
              else 0
            end
          )
          from public.expenses as e
          where e.household_id = ss.household_id
            and e.spent_on between ss.week_start and ss.week_end
            and (
              (not e.is_shared and e.owner_id = ss.recipient_id)
              or e.is_shared
            )
        ),
        0
      ) as spent_total,
      coalesce(
        (
          select count(*)::integer
          from public.expenses as e
          where e.household_id = ss.household_id
            and e.is_shared
            and e.spent_on between ss.week_start and ss.week_end
        ),
        0
      ) as shared_count,
      coalesce(
        (
          select sum(e.amount)
          from public.expenses as e
          where e.household_id = ss.household_id
            and e.is_shared
            and e.spent_on between ss.week_start and ss.week_end
        ),
        0
      ) as shared_total
    from sunday_split as ss
  ),
  sunday_candidates as (
    select
      s.recipient_id as user_id,
      'sunday'::text as kind,
      to_char(local_day, 'YYYY-MM-DD') as send_key,
      'Tu semana en Finanzas'::text as title,
      (
        'Gastaste '
        || private.format_money_ar(round(s.spent_total, 2))
        || case
          when s.shared_count = 0 then '. Sin gastos compartidos'
          when s.shared_count = 1 then
            '. 1 compartido · ' || private.format_money_ar(round(s.shared_total, 2))
          else
            '. '
            || s.shared_count::text
            || ' compartidos · '
            || private.format_money_ar(round(s.shared_total, 2))
        end
        || '. '
        || case
          when debt.signed = 0 then 'Están a mano'
          when debt.signed > 0 then
            s.loader_name || ' te debe ' || private.format_money_ar(abs(debt.signed))
          else
            'Le debés a ' || s.loader_name || ' ' || private.format_money_ar(abs(debt.signed))
        end
      ) as body,
      '/informes'::text as url,
      ('finance-sunday-' || s.recipient_id::text || '-' || to_char(local_day, 'YYYY-MM-DD')) as tag
    from sunday_spent as s
    cross join lateral (
      select private.finance_debt_signed(
        s.household_id,
        s.recipient_id,
        s.loader_id,
        s.month_start
      ) as signed
    ) as debt
  ),
  due as (
    select * from shared_candidates
    union all
    select * from sunday_candidates
  ),
  claimed as (
    insert into public.finance_push_sends as send (user_id, kind, send_key, sent_at)
    select due.user_id, due.kind, due.send_key, p_at
    from due
    on conflict on constraint finance_push_sends_pkey do nothing
    returning send.user_id as claimed_user_id, send.kind as claimed_kind, send.send_key as claimed_key
  )
  select
    due.user_id,
    due.kind,
    due.send_key,
    due.title,
    due.body,
    due.url,
    due.tag
  from due
  join claimed as c
    on c.claimed_user_id = due.user_id
   and c.claimed_kind = due.kind
   and c.claimed_key = due.send_key;
end;
$$;

revoke all on function public.claim_finance_shared_pushes(timestamptz)
  from public, anon, authenticated;
grant execute on function public.claim_finance_shared_pushes(timestamptz) to service_role;
