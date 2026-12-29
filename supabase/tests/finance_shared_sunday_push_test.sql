begin;
select plan(21);

-- Coty + Maru
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    'e1000001-0001-4001-8001-000000000001',
    'shared-push-coty@example.test',
    '{"display_name":"Coty"}'::jsonb
  ),
  (
    'e1000002-0002-4002-8002-000000000002',
    'shared-push-maru@example.test',
    '{"display_name":"Maru"}'::jsonb
  );

select set_config('request.jwt.claim.sub', 'e1000001-0001-4001-8001-000000000001', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"e1000001-0001-4001-8001-000000000001","role":"authenticated"}',
  true
);
set local role authenticated;
select ok(public.create_household() is not null, 'Coty crea hogar');

insert into public.reminder_preferences (
  user_id, enabled, first_time, second_time, ask_times, due_lead_days,
  notify_shared, sunday_summary, silence_enabled, push_enabled
) values (
  'e1000001-0001-4001-8001-000000000001',
  true, '14:00', '21:30', array['14:00','21:30']::time[],
  2, true, false, true, true
);

insert into public.module_notification_prefs (user_id, module, enabled)
values ('e1000001-0001-4001-8001-000000000001', 'finanzas', true);

reset role;

select set_config(
  'test.invite',
  (
    select h.invite_code from public.households as h
    join public.profiles as p on p.household_id = h.id
    where p.id = 'e1000001-0001-4001-8001-000000000001'
  ),
  true
);
select set_config('request.jwt.claim.sub', 'e1000002-0002-4002-8002-000000000002', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"e1000002-0002-4002-8002-000000000002","role":"authenticated"}',
  true
);
set local role authenticated;
select lives_ok($$select public.join_household(current_setting('test.invite'))$$, 'Maru entra');

insert into public.reminder_preferences (
  user_id, enabled, first_time, second_time, ask_times, due_lead_days,
  notify_shared, sunday_summary, silence_enabled, push_enabled
) values (
  'e1000002-0002-4002-8002-000000000002',
  true, '14:00', '21:30', array['14:00','21:30']::time[],
  2, true, false, true, true
);

insert into public.module_notification_prefs (user_id, module, enabled)
values ('e1000002-0002-4002-8002-000000000002', 'finanzas', true);

reset role;

select set_config(
  'test.hid',
  (
    select household_id::text from public.profiles
    where id = 'e1000001-0001-4001-8001-000000000001'
  ),
  true
);
select set_config(
  'test.cat',
  (
    select c.id::text
    from public.categories as c
    where c.household_id = current_setting('test.hid')::uuid
    order by c.name
    limit 1
  ),
  true
);

-- Martes 14:00 AR = 2026-12-29 17:00 UTC
select set_config('test.at', '2026-12-29 17:00:00+00', true);

-- 1) Un gasto compartido de Maru hace 15 min → aviso a Coty
insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000001-0001-4001-8001-000000000001',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Verdura',
  2000,
  '2026-12-29',
  '2026-12-01',
  true,
  current_setting('test.at')::timestamptz - interval '15 minutes'
);

select is(
  (
    select title
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared' and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  'Maru cargó un gasto compartido',
  '1 gasto compartido → título singular a Coty'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'dedupe: shared no se vuelve a claimar'
);

-- 2) Dos gastos de Maru → agrupados
delete from public.finance_push_sends where kind = 'shared';
delete from public.expenses where id = 'e2000001-0001-4001-8001-000000000001';

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values
  (
    'e2000002-0002-4002-8002-000000000002',
    current_setting('test.hid')::uuid,
    'e1000002-0002-4002-8002-000000000002',
    'e1000002-0002-4002-8002-000000000002',
    current_setting('test.cat')::uuid,
    'Pan',
    1000,
    '2026-12-29',
    '2026-12-01',
    true,
    current_setting('test.at')::timestamptz - interval '20 minutes'
  ),
  (
    'e2000003-0003-4003-8003-000000000003',
    current_setting('test.hid')::uuid,
    'e1000002-0002-4002-8002-000000000002',
    'e1000002-0002-4002-8002-000000000002',
    current_setting('test.cat')::uuid,
    'Leche',
    1500,
    '2026-12-29',
    '2026-12-01',
    true,
    current_setting('test.at')::timestamptz - interval '12 minutes'
  );

select is(
  (
    select title
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
      and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  'Maru cargó 2 gastos compartidos',
  'varios gastos del mismo cargador → agrupados'
);

select is(
  (
    select send_key
    from public.finance_push_sends
    where kind = 'shared'
      and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  'e2000003-0003-4003-8003-000000000003',
  'send_key = id del último gasto del grupo'
);

-- 3) Ventana de 10 minutos
delete from public.finance_push_sends where kind = 'shared';
delete from public.expenses where id in (
  'e2000002-0002-4002-8002-000000000002',
  'e2000003-0003-4003-8003-000000000003'
);

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000004-0004-4004-8004-000000000004',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Reciente',
  800,
  '2026-12-29',
  '2026-12-01',
  true,
  current_setting('test.at')::timestamptz - interval '3 minutes'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'menos de 10 minutos desde el último → no envía'
);

-- 4) Horario silencioso 22:00–09:00 AR
delete from public.expenses where id = 'e2000004-0004-4004-8004-000000000004';
select set_config('test.quiet', '2026-12-30 02:30:00+00', true);

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000005-0005-4005-8005-000000000005',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Noche',
  900,
  '2026-12-29',
  '2026-12-01',
  true,
  current_setting('test.quiet')::timestamptz - interval '15 minutes'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.quiet')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'horario silencioso → no envía'
);

select set_config('test.morning', '2026-12-30 12:05:00+00', true);
select is(
  (
    select title
    from public.claim_finance_shared_pushes(current_setting('test.morning')::timestamptz)
    where kind = 'shared'
      and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  'Maru cargó un gasto compartido',
  'después de las 09:00 AR sale lo pendiente del silencio'
);

-- 5) Privado excluido
delete from public.finance_push_sends where kind = 'shared';
delete from public.expenses where id = 'e2000005-0005-4005-8005-000000000005';
select set_config('test.at', '2026-12-29 17:00:00+00', true);

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000006-0006-4006-8006-000000000006',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Privado Maru',
  700,
  '2026-12-29',
  '2026-12-01',
  false,
  current_setting('test.at')::timestamptz - interval '15 minutes'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'gasto privado no genera aviso shared'
);

-- 6) paid_from_bag: shared+bolsa viola el check; privado de bolsa no avisa shared
delete from public.expenses where id = 'e2000006-0006-4006-8006-000000000006';

-- bag_write=on para pasar el trigger y llegar al check expenses_bag_is_private
select set_config('app.bag_write', 'on', true);
select throws_ok(
  $$
  insert into public.expenses (
    id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period,
    is_shared, paid_from_bag, created_at
  ) values (
    'e2000007-0007-4007-8007-000000000007',
    current_setting('test.hid')::uuid,
    'e1000002-0002-4002-8002-000000000002',
    'e1000002-0002-4002-8002-000000000002',
    current_setting('test.cat')::uuid,
    'Desde bolsa shared',
    600,
    '2026-12-29',
    '2026-12-01',
    true,
    true,
    current_setting('test.at')::timestamptz - interval '15 minutes'
  )
  $$,
  '23514',
  null,
  'gasto compartido desde bolsa no existe (check expenses_bag_is_private)'
);
select set_config('app.bag_write', '', true);

select set_config('app.bag_write', 'on', true);
insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period,
  is_shared, paid_from_bag, created_at
) values (
  'e2000007-0007-4007-8007-000000000007',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Desde bolsa',
  600,
  '2026-12-29',
  '2026-12-01',
  false,
  true,
  current_setting('test.at')::timestamptz - interval '15 minutes'
);
select set_config('app.bag_write', '', true);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'paid_from_bag no genera aviso shared'
);

-- 7) Destinatario correcto
delete from public.expenses where id = 'e2000007-0007-4007-8007-000000000007';

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000008-0008-4008-8008-000000000008',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Para Coty',
  1100,
  '2026-12-29',
  '2026-12-01',
  true,
  current_setting('test.at')::timestamptz - interval '15 minutes'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
      and user_id = 'e1000002-0002-4002-8002-000000000002'
  ),
  0,
  'quien cargó no recibe el aviso'
);

select is(
  (
    select user_id::text
    from public.finance_push_sends
    where kind = 'shared'
      and send_key = 'e2000008-0008-4008-8008-000000000008'
  ),
  'e1000001-0001-4001-8001-000000000001',
  'destinatario = la otra del hogar'
);

-- 8) prefs / módulo apagados
delete from public.finance_push_sends where kind = 'shared';
delete from public.expenses where id = 'e2000008-0008-4008-8008-000000000008';
update public.reminder_preferences
set notify_shared = false
where user_id = 'e1000001-0001-4001-8001-000000000001';

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000009-0009-4009-8009-000000000009',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Sin aviso',
  1200,
  '2026-12-29',
  '2026-12-01',
  true,
  current_setting('test.at')::timestamptz - interval '15 minutes'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'notify_shared false → no envía'
);

update public.reminder_preferences
set notify_shared = true
where user_id = 'e1000001-0001-4001-8001-000000000001';
update public.module_notification_prefs
set enabled = false
where user_id = 'e1000001-0001-4001-8001-000000000001' and module = 'finanzas';

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'módulo Finanzas apagado → no envía'
);

update public.module_notification_prefs
set enabled = true
where user_id = 'e1000001-0001-4001-8001-000000000001' and module = 'finanzas';
delete from public.expenses where id = 'e2000009-0009-4009-8009-000000000009';

-- 9) Sin ráfaga retroactiva (>24 h)
insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, created_at
) values (
  'e2000010-0010-4010-8010-000000000010',
  current_setting('test.hid')::uuid,
  'e1000002-0002-4002-8002-000000000002',
  'e1000002-0002-4002-8002-000000000002',
  current_setting('test.cat')::uuid,
  'Viejo',
  1300,
  '2026-12-27',
  '2026-12-01',
  true,
  current_setting('test.at')::timestamptz - interval '30 hours'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.at')::timestamptz)
    where kind = 'shared'
  ),
  0,
  'gasto de hace >24 h no dispara ráfaga'
);

delete from public.expenses where id = 'e2000010-0010-4010-8010-000000000010';

-- 10) Domingo: solo con opt-in y una vez
-- Domingo 27/12/2026 20:02 AR = 27/12/2026 23:02 UTC
select set_config('test.sunday', '2026-12-27 23:02:00+00', true);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.sunday')::timestamptz)
    where kind = 'sunday'
  ),
  0,
  'sunday_summary false → no envía resumen'
);

update public.reminder_preferences
set sunday_summary = true
where user_id = 'e1000001-0001-4001-8001-000000000001';

select is(
  (
    select title
    from public.claim_finance_shared_pushes(current_setting('test.sunday')::timestamptz)
    where kind = 'sunday'
      and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  'Tu semana en Finanzas',
  'domingo 20:00 con opt-in → resumen'
);

select is(
  (
    select count(*)::integer
    from public.claim_finance_shared_pushes(current_setting('test.sunday')::timestamptz)
    where kind = 'sunday'
      and user_id = 'e1000001-0001-4001-8001-000000000001'
  ),
  0,
  'domingo no se duplica el mismo día'
);

set local role authenticated;
select throws_ok(
  $$select public.claim_finance_shared_pushes(now())$$,
  null,
  null,
  'authenticated no ejecuta claim_finance_shared_pushes'
);

select finish();
rollback;
