-- Fotos del catálogo público: solo copias de las piezas marcadas "Visible para clientes".
-- Las fotos originales siguen en el bucket privado product-photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalog-photos', 'catalog-photos', true, 5242880, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

drop policy if exists "catalog_photos_owner_insert" on storage.objects;
create policy "catalog_photos_owner_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'catalog-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "catalog_photos_owner_select" on storage.objects;
create policy "catalog_photos_owner_select" on storage.objects for select to authenticated
  using (bucket_id = 'catalog-photos' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "catalog_photos_owner_delete" on storage.objects;
create policy "catalog_photos_owner_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'catalog-photos' and (storage.foldername(name))[1] = auth.uid()::text);
