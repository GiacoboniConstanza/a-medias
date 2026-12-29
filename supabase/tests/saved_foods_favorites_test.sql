begin;
select plan(6);

-- UUIDs propios del test (no los de seed.sql: 11111111… / 22222222…).
insert into auth.users (id, email, raw_user_meta_data)
values
  (
    'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1',
    'fav-coty@example.test',
    '{"display_name":"Coty"}'::jsonb
  ),
  (
    'f2f2f2f2-f2f2-42f2-82f2-f2f2f2f2f2f2',
    'fav-maru@example.test',
    '{"display_name":"Maru"}'::jsonb
  );

select set_config('request.jwt.claim.sub', 'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1","role":"authenticated"}',
  true
);
set local role authenticated;

insert into public.saved_foods (
  id, owner_id, name, protein_g, is_favorite
) values (
  'a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1',
  'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1',
  'Café con leche',
  4,
  true
);

select is(
  (select is_favorite from public.saved_foods where id = 'a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1'),
  true,
  'Coty ve is_favorite = true en su alimento'
);

insert into public.saved_foods (id, owner_id, name, protein_g)
values (
  'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1',
  'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1',
  'Yogur natural',
  8
);

select is(
  (select is_favorite from public.saved_foods where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1'),
  false,
  'is_favorite default false si no se indica'
);

update public.saved_foods
set is_favorite = true
where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1';

select is(
  (select is_favorite from public.saved_foods where id = 'b1b1b1b1-b1b1-41b1-81b1-b1b1b1b1b1b1'),
  true,
  'Coty puede marcar un alimento como favorito'
);

reset role;

select set_config('request.jwt.claim.sub', 'f2f2f2f2-f2f2-42f2-82f2-f2f2f2f2f2f2', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f2f2f2f2-f2f2-42f2-82f2-f2f2f2f2f2f2","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select count(*) from public.saved_foods where id = 'a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1'),
  0::bigint,
  'Maru no ve el saved_food de Coty (RLS igual)'
);

update public.saved_foods
set is_favorite = false
where id = 'a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1';

reset role;
select set_config('request.jwt.claim.sub', 'f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1","role":"authenticated"}',
  true
);
set local role authenticated;

select is(
  (select is_favorite from public.saved_foods where id = 'a1a1a1a1-a1a1-41a1-81a1-a1a1a1a1a1a1'),
  true,
  'el favorito de Coty sigue true después del intento ajeno'
);

reset role;
select set_config('request.jwt.claim.sub', 'f2f2f2f2-f2f2-42f2-82f2-f2f2f2f2f2f2', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"f2f2f2f2-f2f2-42f2-82f2-f2f2f2f2f2f2","role":"authenticated"}',
  true
);
set local role authenticated;

select throws_ok(
  $$insert into public.saved_foods (owner_id, name, protein_g, is_favorite)
    values ('f1f1f1f1-f1f1-41f1-81f1-f1f1f1f1f1f1', 'Ajeno', 1, true)$$,
  '42501',
  'new row violates row-level security policy for table "saved_foods"',
  'no puede crear un saved_food a nombre de la otra'
);

select * from finish();
rollback;
