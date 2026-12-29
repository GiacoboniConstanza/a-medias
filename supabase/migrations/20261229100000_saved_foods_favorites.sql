-- Favoritos en Mis alimentos / Recientes (issue #11, D7).
-- Columna booleana; RLS de saved_foods no cambia.

alter table public.saved_foods
  add column if not exists is_favorite boolean not null default false;
