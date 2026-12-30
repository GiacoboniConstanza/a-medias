begin;
select plan(6);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('a1111111-1111-4111-8111-111111111111', 'nullcat-a@example.com', '{"display_name":"Ana"}'::jsonb);

insert into public.households (id, invite_code, created_by)
values ('c3333333-3333-4333-8333-333333333333', 'NULLCAT1', 'a1111111-1111-4111-8111-111111111111');

update public.profiles
set household_id = 'c3333333-3333-4333-8333-333333333333'
where id = 'a1111111-1111-4111-8111-111111111111';

insert into public.categories (id, household_id, name, emoji, icon) values
  ('d4444444-4444-4444-8444-444444444444', 'c3333333-3333-4333-8333-333333333333', 'Súper', '🛒', 'cart-shopping');

insert into public.base_salaries (user_id, amount, effective_from) values
  ('a1111111-1111-4111-8111-111111111111', 1000000, '2026-01-01');

insert into public.expenses (
  id, household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared, paid_from_bag
) values
  (
    'e1111111-1111-4111-8111-111111111111',
    'c3333333-3333-4333-8333-333333333333',
    'a1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111',
    null,
    'Sin rubro',
    25000,
    '2026-03-10',
    '2026-03-01',
    false,
    false
  ),
  (
    'e2222222-2222-4222-8222-222222222222',
    'c3333333-3333-4333-8333-333333333333',
    'a1111111-1111-4111-8111-111111111111',
    'a1111111-1111-4111-8111-111111111111',
    'd4444444-4444-4444-8444-444444444444',
    'Verdulería',
    15000,
    '2026-03-12',
    '2026-03-01',
    false,
    false
  );

select set_config('request.jwt.claim.sub', 'a1111111-1111-4111-8111-111111111111', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"a1111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);

create temp table balance_nullcat (payload jsonb);
insert into balance_nullcat
select private.year_balance(2026, date '2026-10-20');

select ok(
  (select payload is not null from balance_nullcat),
  'year_balance responde con gasto sin categoría'
);

select is(
  (
    select item ->> 'expenses'
    from jsonb_array_elements((select payload from balance_nullcat) -> 'months') as item
    where (item ->> 'month')::integer = 3
  ),
  '40000',
  'marzo suma el gasto sin categoría en el total del mes'
);

select ok(
  (
    select exists (
      select 1
      from jsonb_array_elements((select payload from balance_nullcat) -> 'categories') as cat
      where cat ->> 'id' = 'sin-categoria'
    )
  ),
  'aparece la clave sin-categoria'
);

select is(
  (
    select cat ->> 'name'
    from jsonb_array_elements((select payload from balance_nullcat) -> 'categories') as cat
    where cat ->> 'id' = 'sin-categoria'
  ),
  'Sin categoría',
  'nombre amable Sin categoría'
);

select is(
  (
    select cat ->> 'total'
    from jsonb_array_elements((select payload from balance_nullcat) -> 'categories') as cat
    where cat ->> 'id' = 'sin-categoria'
  ),
  '25000',
  'total de sin-categoria es el gasto sin rubro'
);

select is(
  (
    select (cat -> 'months' -> 2)::text
    from jsonb_array_elements((select payload from balance_nullcat) -> 'categories') as cat
    where cat ->> 'id' = 'sin-categoria'
  ),
  '25000',
  'marzo de sin-categoria trae el monto'
);

select * from finish();
rollback;
