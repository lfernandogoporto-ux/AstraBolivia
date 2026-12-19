-- El staff tenía permiso para borrar fotos, pero sin poder verlas la base no borraba ninguna.
-- (Las fotos se siguen viendo igual: el álbum es público por dirección; esto solo permite listarlas.)
create policy "fotos: listar (staff)" on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and (select privado.es('admin', 'directivo', 'staff')));
