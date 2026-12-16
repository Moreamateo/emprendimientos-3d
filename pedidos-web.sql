-- Pedidos desde la web: catálogo público (solo lectura) y pedidos (los visitantes solo pueden agregar).
-- El resto del taller (user_data) sigue privado.

create table if not exists public.public_catalog (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  shop_name text not null default 'Emprendimientos 3D',
  items jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint catalog_items_array check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200)
);
alter table public.public_catalog enable row level security;
revoke all on public.public_catalog from anon, authenticated;
grant select on public.public_catalog to anon, authenticated;
grant insert, update on public.public_catalog to authenticated;
drop policy if exists "catalog_read_all" on public.public_catalog;
create policy "catalog_read_all" on public.public_catalog for select to anon, authenticated using (true);
drop policy if exists "catalog_owner_insert" on public.public_catalog;
create policy "catalog_owner_insert" on public.public_catalog for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "catalog_owner_update" on public.public_catalog;
create policy "catalog_owner_update" on public.public_catalog for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create table if not exists public.web_orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null,
  contact text not null,
  items jsonb not null,
  note text not null default '',
  status text not null default 'nuevo',
  constraint web_orders_name check (char_length(btrim(name)) between 2 and 80),
  constraint web_orders_contact check (char_length(btrim(contact)) between 5 and 120),
  constraint web_orders_note check (char_length(note) <= 1000),
  constraint web_orders_items check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 20),
  constraint web_orders_status check (status in ('nuevo','aceptado','rechazado'))
);
create index if not exists web_orders_owner_created on public.web_orders (owner_id, created_at desc);
alter table public.web_orders enable row level security;
revoke all on public.web_orders from anon, authenticated;
grant insert (owner_id, name, contact, items, note) on public.web_orders to anon, authenticated;
grant select, update (status) on public.web_orders to authenticated;
drop policy if exists "web_orders_public_insert" on public.web_orders;
-- Solo se puede pedir a un taller que publicó su catálogo, y el pedido entra siempre como "nuevo".
create policy "web_orders_public_insert" on public.web_orders for insert to anon, authenticated
  with check (status = 'nuevo' and exists (select 1 from public.public_catalog c where c.owner_id = web_orders.owner_id));
drop policy if exists "web_orders_owner_read" on public.web_orders;
create policy "web_orders_owner_read" on public.web_orders for select to authenticated using (owner_id = auth.uid());
drop policy if exists "web_orders_owner_update" on public.web_orders;
create policy "web_orders_owner_update" on public.web_orders for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Freno anti-spam: como mucho 15 pedidos por hora para un mismo taller.
create or replace function public.web_orders_rate_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.web_orders where owner_id = new.owner_id and created_at > now() - interval '1 hour') >= 15 then
    raise exception 'Demasiados pedidos seguidos. Probá de nuevo más tarde.';
  end if;
  new.status := 'nuevo';
  new.created_at := now();
  return new;
end $$;
revoke execute on function public.web_orders_rate_limit() from public, anon, authenticated;
drop trigger if exists web_orders_rate_limit on public.web_orders;
create trigger web_orders_rate_limit before insert on public.web_orders for each row execute function public.web_orders_rate_limit();
