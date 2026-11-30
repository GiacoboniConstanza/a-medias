begin;
select plan(13);

insert into auth.users (id, email, raw_user_meta_data)
values
  ('d1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1', 'debt-coty@example.test', '{"display_name":"Coty"}'::jsonb),
  ('d2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2', 'debt-maru@example.test', '{"display_name":"Maru"}'::jsonb);

insert into public.households (id, invite_code, created_by)
values ('d0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0', 'DEUDA001', 'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1');

update public.profiles
set household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0'
where id in (
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2'
);

insert into public.categories (id, household_id, name, emoji, icon)
values (
  'd9d9d9d9-d9d9-49d9-89d9-d9d9d9d9d9d9',
  'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0',
  'Súper',
  'cart-shopping',
  'cart-shopping'
);

-- Compartido dic 2026: 40000 pagado por Maru → 50/50 → Coty debe 20k por compartidos
insert into public.expenses (
  household_id, owner_id, payer_id, category_id, title, amount, spent_on, period, is_shared
) values (
  'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd9d9d9d9-d9d9-49d9-89d9-d9d9d9d9d9d9',
  'Alquiler',
  40000.00,
  '2026-12-02',
  '2026-12-01',
  true
);

-- Coty→Maru 60000 abierta
insert into public.transfers (id, from_id, to_id, amount, transferred_on, period, notes, created_by)
values (
  'd8d8d8d8-d8d8-48d8-88d8-d8d8d8d8d8d8',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  60000.00,
  '2026-12-03',
  '2026-12-01',
  'Adelanto',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1'
);

-- Transferencia de un saldar viejo: no cuenta
insert into public.settlements (
  id, household_id, month, debtor_id, creditor_id, amount, expected_amount, settled_by, settled_at
) values (
  'd7d7d7d7-d7d7-47d7-87d7-d7d7d7d7d7d7',
  'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0',
  '2026-10-01',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  100.00,
  100.00,
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  now()
);

select set_config('request.jwt.claim.sub', 'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1', true);
select set_config(
  'request.jwt.claims',
  '{"sub":"d1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1","role":"authenticated"}',
  true
);
select set_config('app.registering_settlement_transfer', '1', true);
insert into public.transfers (id, from_id, to_id, amount, transferred_on, period, notes, created_by, settlement_id)
values (
  'd6d6d6d6-d6d6-46d6-86d6-d6d6d6d6d6d6',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  100.00,
  '2026-10-05',
  '2026-10-01',
  'Saldo 2026-10',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  'd7d7d7d7-d7d7-47d7-87d7-d7d7d7d7d7d7'
);
select set_config('app.registering_settlement_transfer', '', true);

set local role authenticated;

-- D = 60000 + (20000 - 40000) = 40000; Maru debe a Coty
select lives_ok(
  $$select public.settle_shared_month(
      '2026-12-01',
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      40000.00,
      20000.00,
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      true
    )$$,
  'cierra con D=40000'
);

select is(
  (select closed_at is not null from public.transfers where id = 'd8d8d8d8-d8d8-48d8-88d8-d8d8d8d8d8d8'),
  true,
  'cierra la transferencia abierta'
);

select is(
  (select expected_amount from public.settlements where month = '2026-12-01' and household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0'),
  40000.00,
  'expected_amount = |D|'
);

select lives_ok(
  $$select public.undo_shared_month(
      (select id from public.settlements where month = '2026-12-01' and household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0')
    )$$,
  'undo reabre'
);

select is(
  (select closed_at from public.transfers where id = 'd8d8d8d8-d8d8-48d8-88d8-d8d8d8d8d8d8'),
  null,
  'undo deja closed_at null'
);

-- settlementId no cuenta: la de octubre no mueve el D de diciembre
select lives_ok(
  $$select public.settle_shared_month(
      '2026-12-01',
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      40000.00,
      20000.00,
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      false
    )$$,
  'settlement transfer no suma al D'
);

select lives_ok(
  $$select public.undo_shared_month(
      (select id from public.settlements where month = '2026-12-01' and household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0')
    )$$,
  'undo otra vez'
);

-- D=0: equilibrar con devolución 40000 Maru→Coty, shared deja -20k + transfers 60k-40k=20k → D=0
insert into public.transfers (id, from_id, to_id, amount, transferred_on, period, notes, created_by)
values (
  'd5d5d5d5-d5d5-45d5-85d5-d5d5d5d5d5d5',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  40000.00,
  '2026-12-04',
  '2026-12-01',
  'Devolución parcial',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2'
);

select lives_ok(
  $$select public.settle_shared_month(
      '2026-12-01',
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      0,
      0,
      null,
      false
    )$$,
  'D=0 cierra el mes'
);

select is(
  (select amount from public.settlements where month = '2026-12-01' and household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0'),
  0.00,
  'settlement amount 0'
);

select lives_ok(
  $$select public.undo_shared_month(
      (select id from public.settlements where month = '2026-12-01' and household_id = 'd0d0d0d0-d0d0-40d0-80d0-d0d0d0d0d0d0')
    )$$,
  'undo D=0'
);

-- Volver a D=40000 (sacar la devolución)
delete from public.transfers where id = 'd5d5d5d5-d5d5-45d5-85d5-d5d5d5d5d5d5';

-- Validación de monto/deudora
select throws_ok(
  $$select public.settle_shared_month(
      '2026-12-01',
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      40000.00,
      20000.00,
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      false
    )$$,
  'El monto a saldar no cierra',
  'rechaza deudora invertida'
);

select throws_ok(
  $$select public.settle_shared_month(
      '2026-12-01',
      'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      50000.00,
      20000.00,
      'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
      false
    )$$,
  'El monto a saldar no cierra',
  'rechaza monto > D'
);

-- Guard de cerradas: saldar y luego intentar borrar
select public.settle_shared_month(
  '2026-12-01',
  'd2d2d2d2-d2d2-42d2-82d2-d2d2d2d2d2d2',
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  40000.00,
  20000.00,
  'd1d1d1d1-d1d1-41d1-81d1-d1d1d1d1d1d1',
  false
);

select throws_ok(
  $$delete from public.transfers where id = 'd8d8d8d8-d8d8-48d8-88d8-d8d8d8d8d8d8'$$,
  'Para cambiarla, deshacé el saldo',
  'guard bloquea borrar cerrada'
);

select * from finish();
rollback;
