begin;
select plan(8);

insert into auth.users (id, email, raw_user_meta_data)
values
  (
    'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5',
    'habitos-comidas-coty@example.com',
    '{"display_name":"Coty"}'::jsonb
  ),
  (
    'c6c6c6c6-c6c6-46c6-86c6-c6c6c6c6c6c6',
    'habitos-comidas-maru@example.com',
    '{"display_name":"Maru"}'::jsonb
  );

select set_config('request.jwt.claim.sub', 'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5","role":"authenticated"}',
  true
);
set local role authenticated;

insert into public.habits (id, owner_id, name, icon_name, days_of_week, source)
values (
  'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1',
  'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5',
  'Cargué mis comidas',
  'bowl-food',
  array[0, 1, 2, 3, 4, 5, 6]::integer[],
  'comidas'
);

insert into public.habits (id, owner_id, name, icon_name, days_of_week)
values (
  'b2b2b2b2-b2b2-42b2-82b2-b2b2b2b2b2b2',
  'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5',
  'Agua',
  'seedling',
  array[0, 1, 2, 3, 4, 5, 6]::integer[]
);

select is(
  (select source from public.habits where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1'),
  'comidas',
  'la columna source guarda comidas'
);

select throws_ok(
  $$insert into public.habits (owner_id, name, icon_name, days_of_week, source)
    values (
      'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5',
      'Otra comidas',
      'bowl-food',
      array[0]::integer[],
      'comidas'
    )$$,
  '23505',
  NULL,
  'solo un hábito comidas activo por dueña'
);

select throws_ok(
  $$insert into public.habit_checks (habit_id, day)
    values ('b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1', '2026-12-30')$$,
  'P0001',
  'Este hábito se tilda solo',
  'no se puede marcar a mano el hábito automático'
);

select lives_ok(
  $$insert into public.habit_checks (habit_id, day)
    values ('b2b2b2b2-b2b2-42b2-82b2-b2b2b2b2b2b2', '2026-12-30')$$,
  'sigue aceptando tilde en un hábito normal'
);

reset role;

select set_config('request.jwt.claim.sub', 'c6c6c6c6-c6c6-46c6-86c6-c6c6c6c6c6c6', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"c6c6c6c6-c6c6-46c6-86c6-c6c6c6c6c6c6","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.habits where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1'),
  0::bigint,
  'la otra no ve el hábito automático ajeno'
);

select throws_ok(
  $$insert into public.habit_checks (habit_id, day)
    values ('b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1', '2026-12-30')$$,
  'P0001',
  'Ese hábito no es tuyo',
  'la otra no puede tocar el hábito automático ajeno'
);

update public.habits
set name = 'Ajeno'
where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1';

reset role;

select is(
  (select name from public.habits where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1'),
  'Cargué mis comidas',
  'la otra no le cambia el nombre al automático'
);

select set_config('request.jwt.claim.sub', 'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5","role":"authenticated"}',
  true
);
set local role authenticated;

update public.habits
set archived = true
where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1';

select lives_ok(
  $$insert into public.habits (owner_id, name, icon_name, days_of_week, source)
    values (
      'c5c5c5c5-c5c5-45c5-85c5-c5c5c5c5c5c5',
      'Cargué mis comidas',
      'bowl-food',
      array[0, 1, 2, 3, 4, 5, 6]::integer[],
      'comidas'
    )$$,
  'archivado el anterior, se puede crear otro comidas'
);

select * from finish();
rollback;
