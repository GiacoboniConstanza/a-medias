begin;
select plan(12);

insert into auth.users (id, email, raw_user_meta_data)
values
  (
    'f1171111-1111-4111-8111-111111111117',
    'comidas-remind-coty@example.test',
    '{"display_name":"Coty"}'::jsonb
  ),
  (
    'f1172222-2222-4222-8222-222222222217',
    'comidas-remind-maru@example.test',
    '{"display_name":"Maru"}'::jsonb
  );

-- Coty prende Comidas; Maru lo deja apagado (seed lo crea en false).
select set_config('request.jwt.claim.sub', 'f1171111-1111-4111-8111-111111111117', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f1171111-1111-4111-8111-111111111117","role":"authenticated"}',
  true
);
set local role authenticated;

insert into public.user_modules (user_id, module, enabled)
values ('f1171111-1111-4111-8111-111111111117', 'comidas', true)
on conflict (user_id, module) do update set enabled = excluded.enabled;

insert into public.scheduled_reminders (
  id, user_id, module, title, body, local_time, timezone, days_of_week, active, meal_type
)
values (
  'b1171111-1111-4111-8111-111111111117',
  'f1171111-1111-4111-8111-111111111117',
  'comidas',
  '¿Cargaste el almuerzo?',
  'Tocá para anotarlo.',
  '13:30',
  'America/Argentina/Buenos_Aires',
  null,
  true,
  'almuerzo'
);

select is(
  (select count(*) from public.scheduled_reminders where id = 'b1171111-1111-4111-8111-111111111117'),
  1::bigint,
  'dueña ve su recordatorio de comidas'
);

select throws_ok(
  $$insert into public.scheduled_reminders (
      user_id, module, title, local_time, meal_type
    ) values (
      'f1171111-1111-4111-8111-111111111117',
      'comidas',
      'Duplicado',
      '14:00',
      'almuerzo'
    )$$,
  '23505',
  null,
  'una sola fila por persona y momento'
);

reset role;

select set_config('request.jwt.claim.sub', 'f1172222-2222-4222-8222-222222222217', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f1172222-2222-4222-8222-222222222217","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.scheduled_reminders where id = 'b1171111-1111-4111-8111-111111111117'),
  0::bigint,
  'otra no ve el recordatorio de comidas'
);

select throws_ok(
  $$insert into public.scheduled_reminders (
      user_id, module, title, local_time, meal_type
    ) values (
      'f1171111-1111-4111-8111-111111111117',
      'comidas',
      'Ajeno',
      '10:00',
      'desayuno'
    )$$,
  '42501',
  null,
  'no puede insertar recordatorio de comidas a nombre de la otra'
);

update public.scheduled_reminders
set title = 'Hack'
where id = 'b1171111-1111-4111-8111-111111111117';

reset role;

select is(
  (select title from public.scheduled_reminders where id = 'b1171111-1111-4111-8111-111111111117'),
  '¿Cargaste el almuerzo?',
  'otra no le cambia el título del recordatorio de comidas'
);

-- Lógica de claim: Coty con Comidas prendido; Maru con aviso pero módulo apagado.
select set_config('request.jwt.claim.sub', '', true);
set local role postgres;

insert into public.scheduled_reminders (
  id, user_id, module, title, body, local_time, timezone, days_of_week, active, meal_type
)
values (
  'b1172222-2222-4222-8222-222222222217',
  'f1172222-2222-4222-8222-222222222217',
  'comidas',
  '¿Cargaste el almuerzo?',
  'Tocá para anotarlo.',
  '13:30',
  'America/Argentina/Buenos_Aires',
  null,
  true,
  'almuerzo'
);

select is(
  (
    select count(*)
    from public.claim_due_reminders(timestamptz '2026-12-30 13:30:20-03')
    where id = 'b1171111-1111-4111-8111-111111111117'
  ),
  1::bigint,
  'reclama aviso de comidas si el módulo está habilitado'
);

select is(
  (
    select count(*)
    from public.claim_due_reminders(timestamptz '2026-12-30 13:32:20-03')
    where id = 'b1171111-1111-4111-8111-111111111117'
  ),
  0::bigint,
  'no vuelve a reclamar el mismo día aunque cambie la hora del cron'
);

select is(
  (
    select count(*)
    from public.claim_due_reminders(timestamptz '2026-12-30 13:30:20-03')
    where id = 'b1172222-2222-4222-8222-222222222217'
  ),
  0::bigint,
  'no reclama comidas si user_modules.comidas está apagado'
);

select is(
  (select active from public.scheduled_reminders where id = 'b1172222-2222-4222-8222-222222222217'),
  true,
  'no desactiva el registro cuando el módulo está apagado'
);

-- Ventana de 5 minutos solo para comidas; un aviso genérico sigue siendo minuto exacto.
insert into public.scheduled_reminders (
  id, user_id, module, title, local_time, timezone, active
)
values (
  'b1173333-3333-4333-8333-333333333317',
  'f1171111-1111-4111-8111-111111111117',
  'finanzas',
  '¿Gastaste algo hoy?',
  '21:30',
  'America/Argentina/Buenos_Aires',
  true
);

select is(
  (
    select count(*)
    from public.reminders_due_at(timestamptz '2026-12-30 21:32:00-03')
    where id = 'b1173333-3333-4333-8333-333333333317'
  ),
  0::bigint,
  'finanzas no usa la ventana de 5 minutos'
);

update public.scheduled_reminders
set last_sent_at = null
where id = 'b1171111-1111-4111-8111-111111111117';

select is(
  (
    select count(*)
    from public.reminders_due_at(timestamptz '2026-12-30 13:34:20-03')
    where id = 'b1171111-1111-4111-8111-111111111117'
  ),
  1::bigint,
  'comidas toca dentro de la ventana de 5 minutos'
);

select is(
  (
    select count(*)
    from public.reminders_due_at(timestamptz '2026-12-30 13:36:20-03')
    where id = 'b1171111-1111-4111-8111-111111111117'
  ),
  0::bigint,
  'comidas no toca fuera de la ventana de 5 minutos'
);

select * from finish();
rollback;
