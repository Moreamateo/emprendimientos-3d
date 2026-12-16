-- Mercado Pago: copia de solo lectura de los cobros recibidos.
-- Ejecutar una vez en el proyecto Supabase. Idempotente; no toca user_data.
-- Solo la Edge Function mp-sync (service role) escribe; cada cuenta lee sus filas.
begin;

create table if not exists public.mp_movements(
  user_id uuid not null references auth.users(id) on delete cascade,
  mp_id text not null,
  date_created timestamptz,
  date_approved timestamptz,
  status text,
  operation_type text,
  payment_method text,
  description text,
  payer text,
  amount numeric(14,2),
  refunded numeric(14,2) not null default 0,
  fee numeric(14,2) not null default 0,
  net_amount numeric(14,2),
  synced_at timestamptz not null default now(),
  primary key(user_id, mp_id)
);
-- in: cobro recibido · out: pago o transferencia que hiciste.
alter table public.mp_movements add column if not exists direction text not null default 'in';

alter table public.mp_movements enable row level security;
revoke all on public.mp_movements from anon;
revoke insert, update, delete on public.mp_movements from authenticated;
grant select on public.mp_movements to authenticated;

drop policy if exists "mp_movements_select_own" on public.mp_movements;
create policy "mp_movements_select_own" on public.mp_movements for select to authenticated
using (user_id = (select auth.uid()));

commit;
